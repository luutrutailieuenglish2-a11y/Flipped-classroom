import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Type, GenerateContentResponse } from '@google/genai';
import {
  AIFeedbackPayload,
  AIGeneralFeedback,
  AIRubricTemplate,
  AISpeakingFeedback,
  AIWritingFeedback,
  AssignmentCategory,
  RubricBreakdownItem,
  RubricCriterion,
} from '../src/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getSafeMimeType(mimeType: string, fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.mp3') return 'audio/mp3';
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.m4a') return 'audio/mp4';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.webm') return mimeType.startsWith('video/') ? 'video/webm' : 'audio/webm';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.mov') return 'video/quicktime';
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.txt') return 'text/plain';
  return mimeType || 'application/octet-stream';
}

function buildRubricInstructions(
  customRubric?: AIRubricTemplate,
  fallbackRubric?: RubricCriterion[]
): { promptSection: string; rubricTitle?: string } {
  if (customRubric && customRubric.criteria.length > 0) {
    const lines = customRubric.criteria.map((c) => {
      const levelsStr = c.levels
        .map((lv) => `  - ${lv.levelName} (${lv.minPercent}–${lv.maxPercent}%): ${lv.descriptor}`)
        .join('\n');
      return `• Criterion: "${c.name}" (Weight: ${c.weightPercent}%) — ${c.description}\n${levelsStr}`;
    });
    return {
      rubricTitle: customRubric.title,
      promptSection: `\nCUSTOM GRADING RUBRIC: "${customRubric.title}"\nYou MUST evaluate and map your scoring into the "rubricBreakdown" array for EVERY criterion listed below, matching the student's performance to the appropriate achievement level descriptor:\n${lines.join('\n')}\nFor each criterion, return criterionName (exact match), weightPercent, achievedLevel (exact levelName), scoreOutOf100 (0-100), weightedPoints (scoreOutOf100 * weightPercent / 100), evidenceAndJustification, and nextStep.`,
    };
  }

  if (fallbackRubric && fallbackRubric.length > 0) {
    const totalPts = fallbackRubric.reduce((s, r) => s + (r.maxPoints || 0), 0) || 100;
    const lines = fallbackRubric.map((r) => {
      const weight = Math.round(((r.maxPoints || 0) / totalPts) * 100);
      return `• Criterion: "${r.criterion}" (Weight: ${weight}%) — ${r.description}`;
    });
    return {
      rubricTitle: 'Assignment Rubric',
      promptSection: `\nASSIGNMENT RUBRIC:\nMap your evaluation into the "rubricBreakdown" array for EVERY criterion below:\n${lines.join('\n')}`,
    };
  }

  return { promptSection: '' };
}

function normalizeRubricBreakdown(
  rawBreakdown: any,
  customRubric?: AIRubricTemplate
): { breakdown: RubricBreakdownItem[] | undefined; weightedOverall: number | null } {
  if (!Array.isArray(rawBreakdown) || rawBreakdown.length === 0) {
    return { breakdown: undefined, weightedOverall: null };
  }
  const items: RubricBreakdownItem[] = rawBreakdown.map((item: any, idx: number) => {
    const templateCrit = customRubric?.criteria[idx];
    const weightPercent = Number(item.weightPercent ?? templateCrit?.weightPercent ?? 25);
    const scoreOutOf100 = Math.min(100, Math.max(0, Number(item.scoreOutOf100 ?? 75)));
    const weightedPoints = Number(((scoreOutOf100 * weightPercent) / 100).toFixed(1));
    return {
      criterionName: item.criterionName || templateCrit?.name || `Criterion ${idx + 1}`,
      weightPercent,
      achievedLevel: item.achievedLevel || 'Proficient',
      scoreOutOf100,
      weightedPoints,
      evidenceAndJustification: item.evidenceAndJustification || '',
      nextStep: item.nextStep || '',
    };
  });
  const totalWeight = items.reduce((s, x) => s + x.weightPercent, 0);
  const totalWeighted = items.reduce((s, x) => s + x.weightedPoints, 0);
  const weightedOverall =
    totalWeight > 0 ? Math.round((totalWeighted / totalWeight) * 100) : null;
  return { breakdown: items, weightedOverall };
}

const RUBRIC_BREAKDOWN_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      criterionName: { type: Type.STRING },
      weightPercent: { type: Type.NUMBER },
      achievedLevel: { type: Type.STRING },
      scoreOutOf100: { type: Type.NUMBER },
      weightedPoints: { type: Type.NUMBER },
      evidenceAndJustification: { type: Type.STRING },
      nextStep: { type: Type.STRING },
    },
  },
};

export async function analyzeSpeakingSubmission(params: {
  studentName: string;
  assignmentTitle: string;
  instructions: string;
  transcript?: string;
  mediaFilePath?: string;
  mediaMimeType?: string;
  mediaFileName?: string;
  customRubric?: AIRubricTemplate;
  fallbackRubric?: RubricCriterion[];
}): Promise<AISpeakingFeedback> {
  const ai = getGeminiClient();
  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  let hasMedia = false;
  if (params.mediaFilePath && fs.existsSync(params.mediaFilePath)) {
    const stat = fs.statSync(params.mediaFilePath);
    if (stat.size <= 18 * 1024 * 1024) {
      const data = fs.readFileSync(params.mediaFilePath).toString('base64');
      const mimeType = getSafeMimeType(
        params.mediaMimeType || 'audio/webm',
        params.mediaFileName || 'recording.webm'
      );
      parts.push({ inlineData: { mimeType, data } });
      hasMedia = true;
    }
  }

  if (!hasMedia && !params.transcript?.trim()) {
    throw new Error(
      'No audio/video recording or transcript found to analyze for this speaking submission.'
    );
  }

  const { promptSection, rubricTitle } = buildRubricInstructions(
    params.customRubric,
    params.fallbackRubric
  );

  const promptText = `You are an encouraging, thorough ESL/EFL English speaking coach assisting Ms. Hung's English Class.
Analyze this student's speaking submission for English language development (not merely assigning a grade).

Student: ${params.studentName}
Assignment: ${params.assignmentTitle}
Assignment Instructions: ${params.instructions}
${params.transcript?.trim() ? `Student's Notes / Transcript:\n"""\n${params.transcript.trim()}\n"""` : 'No written transcript was submitted; transcribe and evaluate directly from the attached audio/video.'}
${promptSection}

Evaluate all 6 dimensions on a suggested 1-10 scale (remember: scores are suggestions for teacher review):
1. Pronunciation (clarity, word stress, vowel/consonant accuracy, intonation)
2. Fluency (pace, natural pausing, hesitations/fillers)
3. Grammar (tense accuracy, subject-verb agreement, sentence complexity)
4. Vocabulary (range, collocations, natural phrasing)
5. Coherence and organization (signposting, logical flow)
6. Task completion (answering the prompt thoroughly)

Provide:
- An accurate verbatim transcript of what the student said (if audio/video is attached).
- Specific pronunciation issues with the word/sound, approximate timestamp (e.g., "0:12" if observable from audio, or "General" if text-only), what happened, and a practical tip.
- Specific grammar corrections (original phrase -> corrected phrase -> clear ESL explanation -> optional timestamp).
- Vocabulary improvement suggestions with more natural expressions.
- Fluency and hesitation analysis.
- Estimated CEFR level (e.g., "B1", "B1+", "B2") with brief evidence-based justification.
- Actionable, personalized recommendations for the student's next practice.`;

  parts.push({ text: promptText });

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a specialist ESL/EFL pedagogical coach. Be warm, specific, accurate, and constructive. Return valid JSON matching the requested schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallAssessment: { type: Type.STRING },
          estimatedCefr: { type: Type.STRING },
          cefrJustification: { type: Type.STRING },
          transcript: { type: Type.STRING },
          suggestedScores: {
            type: Type.OBJECT,
            properties: {
              pronunciation: { type: Type.NUMBER },
              fluency: { type: Type.NUMBER },
              grammar: { type: Type.NUMBER },
              vocabulary: { type: Type.NUMBER },
              coherence: { type: Type.NUMBER },
              taskCompletion: { type: Type.NUMBER },
              overallSuggested: { type: Type.NUMBER },
            },
          },
          pronunciationIssues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                wordOrSound: { type: Type.STRING },
                timestamp: { type: Type.STRING },
                issue: { type: Type.STRING },
                tip: { type: Type.STRING },
              },
            },
          },
          grammarCorrections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                corrected: { type: Type.STRING },
                explanation: { type: Type.STRING },
                timestamp: { type: Type.STRING },
              },
            },
          },
          vocabularySuggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                naturalAlternative: { type: Type.STRING },
                note: { type: Type.STRING },
              },
            },
          },
          fluencyAnalysis: { type: Type.STRING },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rubricBreakdown: RUBRIC_BREAKDOWN_SCHEMA,
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const { breakdown, weightedOverall } = normalizeRubricBreakdown(
    parsed.rubricBreakdown,
    params.customRubric
  );

  return {
    mode: 'speaking',
    overallAssessment: parsed.overallAssessment || 'Speaking analysis completed.',
    estimatedCefr: parsed.estimatedCefr || 'B1',
    cefrJustification: parsed.cefrJustification || '',
    transcript: parsed.transcript || params.transcript || '',
    suggestedScores: {
      pronunciation: Number(parsed.suggestedScores?.pronunciation ?? 7),
      fluency: Number(parsed.suggestedScores?.fluency ?? 7),
      grammar: Number(parsed.suggestedScores?.grammar ?? 7),
      vocabulary: Number(parsed.suggestedScores?.vocabulary ?? 7),
      coherence: Number(parsed.suggestedScores?.coherence ?? 7),
      taskCompletion: Number(parsed.suggestedScores?.taskCompletion ?? 7),
      overallSuggested:
        weightedOverall ?? Number(parsed.suggestedScores?.overallSuggested ?? 70),
    },
    pronunciationIssues: Array.isArray(parsed.pronunciationIssues) ? parsed.pronunciationIssues : [],
    grammarCorrections: Array.isArray(parsed.grammarCorrections) ? parsed.grammarCorrections : [],
    vocabularySuggestions: Array.isArray(parsed.vocabularySuggestions) ? parsed.vocabularySuggestions : [],
    fluencyAnalysis: parsed.fluencyAnalysis || '',
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    rubricTitle,
    rubricBreakdown: breakdown,
    generatedAt: new Date().toISOString(),
  };
}

export async function analyzeWritingSubmission(params: {
  studentName: string;
  assignmentTitle: string;
  instructions: string;
  textContent?: string;
  documentFilePath?: string;
  documentMimeType?: string;
  documentFileName?: string;
  customRubric?: AIRubricTemplate;
  fallbackRubric?: RubricCriterion[];
}): Promise<AIWritingFeedback> {
  const ai = getGeminiClient();
  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  let hasDoc = false;
  if (params.documentFilePath && fs.existsSync(params.documentFilePath)) {
    const ext = path.extname(params.documentFileName || '').toLowerCase();
    const stat = fs.statSync(params.documentFilePath);
    if (ext === '.pdf' && stat.size <= 15 * 1024 * 1024) {
      const data = fs.readFileSync(params.documentFilePath).toString('base64');
      parts.push({ inlineData: { mimeType: 'application/pdf', data } });
      hasDoc = true;
    } else if (ext === '.txt' && stat.size <= 1024 * 1024) {
      const txt = fs.readFileSync(params.documentFilePath, 'utf8');
      parts.push({ text: `Uploaded text file content:\n"""\n${txt}\n"""` });
      hasDoc = true;
    }
  }

  if (!hasDoc && !params.textContent?.trim()) {
    throw new Error('No written text or readable PDF/TXT document found to analyze.');
  }

  const { promptSection, rubricTitle } = buildRubricInstructions(
    params.customRubric,
    params.fallbackRubric
  );

  const promptText = `You are a supportive, insightful ESL/EFL English writing teacher assisting Ms. Hung's English Class.
Analyze this student's writing submission. IMPORTANT: Preserve the student's original ideas, voice, and argument—do NOT completely rewrite their essay for them.

Student: ${params.studentName}
Assignment: ${params.assignmentTitle}
Assignment Instructions: ${params.instructions}
${params.textContent?.trim() ? `Student's Written Submission:\n"""\n${params.textContent.trim()}\n"""` : 'Evaluate the attached document.'}
${promptSection}

Evaluate all 6 criteria (suggested 1-10 sub-scores and 0-100 overallSuggested, strictly as teacher-reviewable suggestions):
1. Task achievement
2. Coherence and cohesion
3. Grammar accuracy
4. Vocabulary range and appropriateness
5. Sentence structures
6. Spelling and punctuation

Provide:
- Overall comments and estimated CEFR level.
- Strengths of the writing (what the student did well).
- Specific identified errors (category, exact originalSentence from the student's text, correctedSentence, clear ESL grammar/mechanics explanation).
- Vocabulary suggestions (originalWord, 2-3 betterAlternatives suitable for their level, reason).
- 2-3 improved sentence examples that keep the student's own meaning while modeling smoother syntax.
- Personalized recommendations for improvement.`;

  parts.push({ text: promptText });

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are an ESL/EFL writing specialist. Focus on developmental feedback while preserving the student voice. Return valid JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallComments: { type: Type.STRING },
          estimatedCefr: { type: Type.STRING },
          suggestedScores: {
            type: Type.OBJECT,
            properties: {
              taskAchievement: { type: Type.NUMBER },
              coherence: { type: Type.NUMBER },
              grammarAccuracy: { type: Type.NUMBER },
              vocabularyRange: { type: Type.NUMBER },
              sentenceStructure: { type: Type.NUMBER },
              spellingPunctuation: { type: Type.NUMBER },
              overallSuggested: { type: Type.NUMBER },
            },
          },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          errors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                originalSentence: { type: Type.STRING },
                correctedSentence: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
            },
          },
          vocabularySuggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                originalWord: { type: Type.STRING },
                betterAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                reason: { type: Type.STRING },
              },
            },
          },
          improvedExamples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
                note: { type: Type.STRING },
              },
            },
          },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          rubricBreakdown: RUBRIC_BREAKDOWN_SCHEMA,
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const { breakdown, weightedOverall } = normalizeRubricBreakdown(
    parsed.rubricBreakdown,
    params.customRubric
  );

  return {
    mode: 'writing',
    overallComments: parsed.overallComments || 'Writing analysis completed.',
    estimatedCefr: parsed.estimatedCefr || 'B1',
    suggestedScores: {
      taskAchievement: Number(parsed.suggestedScores?.taskAchievement ?? 7),
      coherence: Number(parsed.suggestedScores?.coherence ?? 7),
      grammarAccuracy: Number(parsed.suggestedScores?.grammarAccuracy ?? 7),
      vocabularyRange: Number(parsed.suggestedScores?.vocabularyRange ?? 7),
      sentenceStructure: Number(parsed.suggestedScores?.sentenceStructure ?? 7),
      spellingPunctuation: Number(parsed.suggestedScores?.spellingPunctuation ?? 7),
      overallSuggested:
        weightedOverall ?? Number(parsed.suggestedScores?.overallSuggested ?? 70),
    },
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    errors: Array.isArray(parsed.errors) ? parsed.errors : [],
    vocabularySuggestions: Array.isArray(parsed.vocabularySuggestions) ? parsed.vocabularySuggestions : [],
    improvedExamples: Array.isArray(parsed.improvedExamples) ? parsed.improvedExamples : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    rubricTitle,
    rubricBreakdown: breakdown,
    generatedAt: new Date().toISOString(),
  };
}

export async function analyzeGeneralSubmission(params: {
  studentName: string;
  assignmentTitle: string;
  category: AssignmentCategory;
  instructions: string;
  textContent?: string;
  customRubric?: AIRubricTemplate;
  fallbackRubric?: RubricCriterion[];
}): Promise<AIGeneralFeedback> {
  const ai = getGeminiClient();
  const { promptSection, rubricTitle } = buildRubricInstructions(
    params.customRubric,
    params.fallbackRubric
  );

  const promptText = `You are an ESL/EFL specialist assisting Ms. Hung's English Class.
Analyze this student's ${params.category} assignment submission.

Student: ${params.studentName}
Assignment: ${params.assignmentTitle}
Category: ${params.category}
Instructions: ${params.instructions}
Student Work:
"""
${params.textContent || '(Student submitted attached project/multimedia file)'}
"""
${promptSection}

Provide developmental feedback on comprehension, accuracy, and language use, plus strengths, areas to improve, and actionable recommendations.`;

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,
    config: {
      systemInstruction:
        'Provide clear, encouraging ESL/EFL feedback in JSON format matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallComments: { type: Type.STRING },
          suggestedScores: {
            type: Type.OBJECT,
            properties: {
              comprehension: { type: Type.NUMBER },
              accuracy: { type: Type.NUMBER },
              languageUse: { type: Type.NUMBER },
              overallSuggested: { type: Type.NUMBER },
            },
          },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          areasToImprove: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                point: { type: Type.STRING },
                suggestion: { type: Type.STRING },
              },
            },
          },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          rubricBreakdown: RUBRIC_BREAKDOWN_SCHEMA,
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const { breakdown, weightedOverall } = normalizeRubricBreakdown(
    parsed.rubricBreakdown,
    params.customRubric
  );

  return {
    mode: 'general',
    overallComments: parsed.overallComments || 'Analysis completed.',
    suggestedScores: {
      comprehension: Number(parsed.suggestedScores?.comprehension ?? 8),
      accuracy: Number(parsed.suggestedScores?.accuracy ?? 8),
      languageUse: Number(parsed.suggestedScores?.languageUse ?? 8),
      overallSuggested:
        weightedOverall ?? Number(parsed.suggestedScores?.overallSuggested ?? 80),
    },
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    areasToImprove: Array.isArray(parsed.areasToImprove) ? parsed.areasToImprove : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    rubricTitle,
    rubricBreakdown: breakdown,
    generatedAt: new Date().toISOString(),
  };
}

export async function runSubmissionAIAnalysis(params: {
  category: AssignmentCategory;
  studentName: string;
  assignmentTitle: string;
  instructions: string;
  textContent?: string;
  transcript?: string;
  mediaFilePath?: string;
  mediaMimeType?: string;
  mediaFileName?: string;
  customRubric?: AIRubricTemplate;
  fallbackRubric?: RubricCriterion[];
}): Promise<AIFeedbackPayload> {
  if (params.category === 'speaking' || params.category === 'presentation') {
    return analyzeSpeakingSubmission(params);
  }
  if (params.category === 'writing') {
    return analyzeWritingSubmission({
      studentName: params.studentName,
      assignmentTitle: params.assignmentTitle,
      instructions: params.instructions,
      textContent: params.textContent,
      documentFilePath: params.mediaFilePath,
      documentMimeType: params.mediaMimeType,
      documentFileName: params.mediaFileName,
      customRubric: params.customRubric,
      fallbackRubric: params.fallbackRubric,
    });
  }
  return analyzeGeneralSubmission({
    studentName: params.studentName,
    assignmentTitle: params.assignmentTitle,
    category: params.category,
    instructions: params.instructions,
    textContent: params.textContent || params.transcript,
    customRubric: params.customRubric,
    fallbackRubric: params.fallbackRubric,
  });
}
