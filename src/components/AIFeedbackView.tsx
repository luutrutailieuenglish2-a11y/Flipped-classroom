import React, { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, RotateCcw, Save, AlertCircle } from 'lucide-react';
import {
  AIFeedbackPayload,
  AISpeakingFeedback,
  AIWritingFeedback,
  PostClassAssignment,
  Submission,
} from '../types';
import { apiFetch, formatDateTime } from '../lib/api';

interface AIFeedbackViewProps {
  submission: Submission;
  assignment: PostClassAssignment;
  isTeacher: boolean;
  onUpdated: () => Promise<void>;
}

const ScoreBar: React.FC<{ label: string; value: number; max?: number }> = ({
  label,
  value,
  max = 10,
}) => {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-700 font-semibold">{label}</span>
        <span className="font-mono-tabular font-bold text-[#122B56]">
          {value}/{max}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #0284C7 0%, #0EA5E9 100%)',
          }}
        />
      </div>
    </div>
  );
};

export const AIFeedbackView: React.FC<AIFeedbackViewProps> = ({
  submission,
  assignment,
  isTeacher,
  onUpdated,
}) => {
  const activeFeedback: AIFeedbackPayload | undefined = isTeacher
    ? submission.aiFeedbackDraft || submission.aiFeedbackReleased
    : submission.aiReleasedToStudent
    ? submission.aiFeedbackReleased
    : undefined;

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [teacherScore, setTeacherScore] = useState<string>(
    submission.teacherScore !== undefined ? String(submission.teacherScore) : ''
  );
  const [teacherComments, setTeacherComments] = useState<string>(submission.teacherComments || '');
  const [editableOverview, setEditableOverview] = useState<string>('');
  const [editableCefr, setEditableCefr] = useState<string>('');

  useEffect(() => {
    setTeacherScore(submission.teacherScore !== undefined ? String(submission.teacherScore) : '');
    setTeacherComments(submission.teacherComments || '');
    if (activeFeedback) {
      setEditableOverview(
        activeFeedback.mode === 'speaking'
          ? activeFeedback.overallAssessment
          : activeFeedback.overallComments
      );
      if (activeFeedback.mode !== 'general') {
        setEditableCefr(activeFeedback.estimatedCefr || '');
      }
    } else {
      setEditableOverview('');
      setEditableCefr('');
    }
  }, [submission.id, activeFeedback?.generatedAt]);

  const handleGenerateAI = async () => {
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      await apiFetch(`/api/submissions/${submission.id}/ai-analyze`, {
        method: 'POST',
      });
      await onUpdated();
      setNotice('AI draft feedback generated. Review or edit below before releasing to the student.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleReviewAction = async (action: 'save_draft' | 'release' | 'request_revision') => {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      let updatedDraft = activeFeedback ? { ...activeFeedback } : undefined;
      if (updatedDraft) {
        if (updatedDraft.mode === 'speaking') {
          (updatedDraft as AISpeakingFeedback).overallAssessment = editableOverview;
          (updatedDraft as AISpeakingFeedback).estimatedCefr = editableCefr;
        } else if (updatedDraft.mode === 'writing') {
          (updatedDraft as AIWritingFeedback).overallComments = editableOverview;
          (updatedDraft as AIWritingFeedback).estimatedCefr = editableCefr;
        } else {
          updatedDraft.overallComments = editableOverview;
        }
      }

      await apiFetch(`/api/submissions/${submission.id}/review`, {
        method: 'PUT',
        body: JSON.stringify({
          teacherScore: teacherScore === '' ? undefined : Number(teacherScore),
          teacherComments,
          aiFeedbackDraft: updatedDraft,
          action,
        }),
      });
      await onUpdated();
      setNotice(
        action === 'release'
          ? 'Feedback approved and released to the student.'
          : action === 'request_revision'
          ? 'Assignment returned to the student for revision.'
          : 'Teacher review draft saved.'
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!isTeacher && !submission.aiReleasedToStudent && !submission.teacherComments) {
    return (
      <div className="border border-slate-200 rounded-2xl bg-white p-7 text-center space-y-2 shadow-xs">
        <p className="text-base font-bold text-[#122B56]">Feedback Pending Teacher Review</p>
        <p className="text-[15px] text-slate-600 max-w-lg mx-auto">
          Ms. Hung reviews all AI-generated suggestions and adds her own personalized guidance before releasing feedback.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] text-red-700 font-medium flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Teacher Action Header */}
      {isTeacher && (
        <div className="border border-sky-200 rounded-2xl bg-sky-50/70 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-base font-bold text-[#122B56]">
              AI Learning Assistant · {assignment.aiEnabled ? 'Enabled for this assignment' : 'Disabled by teacher'}
            </p>
            <p className="text-sm text-slate-700">
              {submission.aiReleasedToStudent
                ? `Released to student on ${formatDateTime(submission.reviewedAt)}`
                : activeFeedback
                ? 'Draft ready for teacher review — hidden from student until approved.'
                : 'Generate AI diagnostic feedback to review pronunciation, grammar, and vocabulary.'}
            </p>
          </div>
          {assignment.aiEnabled && (
            <button
              type="button"
              onClick={handleGenerateAI}
              disabled={generating}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap shadow-xs"
            >
              <Sparkles className="w-4 h-4 text-[#BAE6FD]" />
              <span>{generating ? 'Analyzing with Gemini...' : activeFeedback ? 'Re-run AI Analysis' : 'Generate AI Feedback'}</span>
            </button>
          )}
        </div>
      )}

      {/* Teacher's Personal Comments & Score */}
      {(!isTeacher && (submission.teacherComments || submission.teacherScore !== undefined)) && (
        <div className="border border-emerald-200 rounded-2xl bg-emerald-50/50 p-6 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <h4 className="font-display text-lg font-bold text-[#122B56]">Ms. Hung&apos;s Feedback</h4>
            {submission.teacherScore !== undefined && (
              <span className="font-mono-tabular text-base font-bold text-emerald-800">
                Score: {submission.teacherScore}/{submission.maxScore}
              </span>
            )}
          </div>
          {submission.teacherComments && (
            <p className="text-base text-slate-800 leading-relaxed whitespace-pre-wrap">
              {submission.teacherComments}
            </p>
          )}
        </div>
      )}

      {/* Structured AI Feedback Display */}
      {activeFeedback && (
        <div className="border border-slate-200 rounded-2xl bg-white p-6 sm:p-7 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-sm text-slate-600">
                AI Language Development Report · Generated {formatDateTime(activeFeedback.generatedAt)}
              </p>
              <h4 className="font-display text-xl font-bold text-[#122B56] mt-1">
                {activeFeedback.mode === 'speaking'
                  ? 'Speaking Performance Insights'
                  : activeFeedback.mode === 'writing'
                  ? 'Writing Craft & Grammar Insights'
                  : 'Language Practice Insights'}
              </h4>
            </div>
            <div className="text-right">
              {activeFeedback.mode !== 'general' && (
                <p className="text-base font-bold text-[#122B56] font-mono-tabular">
                  Estimated CEFR: {activeFeedback.estimatedCefr}
                </p>
              )}
              <p className="text-sm text-slate-600 font-mono-tabular">
                AI Suggested Score: {activeFeedback.suggestedScores.overallSuggested}/100 (Advisory only)
              </p>
            </div>
          </div>

          {/* Overview */}
          <div className="space-y-2">
            <h5 className="text-sm font-bold text-slate-600 uppercase tracking-wider">
              Overall Assessment
            </h5>
            {isTeacher ? (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={editableOverview}
                  onChange={(e) => setEditableOverview(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
                {activeFeedback.mode !== 'general' && (
                  <div className="flex items-center gap-3">
                    <label className="text-sm font-semibold text-slate-700">Estimated CEFR Level:</label>
                    <input
                      type="text"
                      value={editableCefr}
                      onChange={(e) => setEditableCefr(e.target.value)}
                      className="w-32 px-3 py-1.5 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-base text-slate-800 leading-relaxed">
                {activeFeedback.mode === 'speaking'
                  ? activeFeedback.overallAssessment
                  : activeFeedback.overallComments}
              </p>
            )}
          </div>

          {/* Dimension Scores */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {activeFeedback.mode === 'speaking' && (
              <>
                <ScoreBar label="Pronunciation" value={activeFeedback.suggestedScores.pronunciation} />
                <ScoreBar label="Fluency" value={activeFeedback.suggestedScores.fluency} />
                <ScoreBar label="Grammar" value={activeFeedback.suggestedScores.grammar} />
                <ScoreBar label="Vocabulary" value={activeFeedback.suggestedScores.vocabulary} />
                <ScoreBar label="Coherence" value={activeFeedback.suggestedScores.coherence} />
                <ScoreBar label="Task Completion" value={activeFeedback.suggestedScores.taskCompletion} />
              </>
            )}
            {activeFeedback.mode === 'writing' && (
              <>
                <ScoreBar label="Task Achievement" value={activeFeedback.suggestedScores.taskAchievement} />
                <ScoreBar label="Coherence & Cohesion" value={activeFeedback.suggestedScores.coherence} />
                <ScoreBar label="Grammar Accuracy" value={activeFeedback.suggestedScores.grammarAccuracy} />
                <ScoreBar label="Vocabulary Range" value={activeFeedback.suggestedScores.vocabularyRange} />
                <ScoreBar label="Sentence Structure" value={activeFeedback.suggestedScores.sentenceStructure} />
                <ScoreBar label="Spelling & Punctuation" value={activeFeedback.suggestedScores.spellingPunctuation} />
              </>
            )}
            {activeFeedback.mode === 'general' && (
              <>
                <ScoreBar label="Comprehension" value={activeFeedback.suggestedScores.comprehension} />
                <ScoreBar label="Accuracy" value={activeFeedback.suggestedScores.accuracy} />
                <ScoreBar label="Language Use" value={activeFeedback.suggestedScores.languageUse} />
              </>
            )}
          </div>

          {/* Custom Rubric Breakdown */}
          {activeFeedback.rubricBreakdown && activeFeedback.rubricBreakdown.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-sm font-bold text-slate-600 uppercase tracking-wider">
                  Rubric Assessment Breakdown
                  {activeFeedback.rubricTitle ? ` · ${activeFeedback.rubricTitle}` : ''}
                </h5>
                <span className="text-sm font-mono-tabular font-bold text-[#122B56]">
                  Weighted Total:{' '}
                  {Math.round(
                    activeFeedback.rubricBreakdown.reduce((acc, r) => acc + r.weightedPoints, 0)
                  )}
                  /100
                </span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {activeFeedback.rubricBreakdown.map((item, idx) => (
                  <div key={idx} className="p-4 space-y-1.5 text-sm bg-slate-50/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#122B56] text-[15px]">
                        {item.criterionName}{' '}
                        <span className="font-mono-tabular font-normal text-slate-500">
                          ({item.weightPercent}% weight)
                        </span>
                      </span>
                      <span className="font-mono-tabular font-bold text-[#0284C7]">
                        {item.achievedLevel} · {item.scoreOutOf100}/100 ({item.weightedPoints} pts)
                      </span>
                    </div>
                    <p className="text-[15px] text-slate-700 leading-relaxed">{item.evidenceAndJustification}</p>
                    {item.nextStep && (
                      <p className="text-sm text-[#0284C7] font-semibold">Next step: {item.nextStep}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Speaking Specific Sections */}
          {activeFeedback.mode === 'speaking' && (
            <div className="space-y-5 pt-4 border-t border-slate-100">
              {activeFeedback.transcript && (
                <div className="space-y-1.5">
                  <h5 className="text-sm font-bold text-slate-600">Observed Transcript</h5>
                  <p className="text-base text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-4 leading-relaxed">
                    {activeFeedback.transcript}
                  </p>
                </div>
              )}

              {activeFeedback.fluencyAnalysis && (
                <div className="space-y-1.5">
                  <h5 className="text-sm font-bold text-slate-600">Fluency &amp; Pacing Analysis</h5>
                  <p className="text-base text-slate-800 leading-relaxed">{activeFeedback.fluencyAnalysis}</p>
                </div>
              )}

              {activeFeedback.pronunciationIssues.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Pronunciation Focus Points</h5>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {activeFeedback.pronunciationIssues.map((p, idx) => (
                      <div key={idx} className="p-4 text-[15px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#122B56]">{p.wordOrSound}</span>
                          {p.timestamp && (
                            <span className="text-sm font-mono-tabular text-slate-500">{p.timestamp}</span>
                          )}
                        </div>
                        <p className="text-sm text-slate-700">{p.issue}</p>
                        <p className="text-sm text-[#0284C7] font-semibold">Practice tip: {p.tip}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeFeedback.grammarCorrections.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Grammar Adjustments</h5>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {activeFeedback.grammarCorrections.map((g, idx) => (
                      <div key={idx} className="p-4 text-[15px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm text-red-700 line-through">{g.original}</p>
                          {g.timestamp && (
                            <span className="text-sm font-mono-tabular text-slate-500">{g.timestamp}</span>
                          )}
                        </div>
                        <p className="text-base font-semibold text-emerald-700">{g.corrected}</p>
                        <p className="text-sm text-slate-600">{g.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeFeedback.vocabularySuggestions.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">More Natural Expressions</h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {activeFeedback.vocabularySuggestions.map((v, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-sky-50/40 text-sm space-y-1">
                        <p className="text-slate-600">Instead of: <span className="text-slate-900 font-semibold">{v.original}</span></p>
                        <p className="text-[#0284C7] font-bold">Try: {v.naturalAlternative}</p>
                        <p className="text-slate-700">{v.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Writing Specific Sections */}
          {activeFeedback.mode === 'writing' && (
            <div className="space-y-5 pt-4 border-t border-slate-100">
              {activeFeedback.strengths.length > 0 && (
                <div className="space-y-1.5">
                  <h5 className="text-sm font-bold text-slate-600">Writing Strengths</h5>
                  <ul className="space-y-1.5 text-base text-slate-800 list-disc pl-5">
                    {activeFeedback.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeFeedback.errors.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Targeted Grammar &amp; Mechanics Fixes</h5>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {activeFeedback.errors.map((errItem, idx) => (
                      <div key={idx} className="p-4 space-y-1 text-[15px]">
                        <p className="text-sm font-bold text-slate-600">{errItem.category}</p>
                        <p className="text-sm text-red-700">{errItem.originalSentence}</p>
                        <p className="text-base font-semibold text-emerald-700">{errItem.correctedSentence}</p>
                        <p className="text-sm text-slate-600">{errItem.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeFeedback.vocabularySuggestions.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Vocabulary Upgrades</h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {activeFeedback.vocabularySuggestions.map((v, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-sky-50/40 text-sm space-y-1">
                        <p className="font-bold text-[#122B56] text-[15px]">
                          {v.originalWord} → {v.betterAlternatives.join(', ')}
                        </p>
                        <p className="text-slate-700">{v.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeFeedback.improvedExamples.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Polished Sentence Models (Preserving Your Ideas)</h5>
                  <div className="space-y-2.5">
                    {activeFeedback.improvedExamples.map((ex, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 text-sm space-y-1">
                        <p className="text-slate-600">Original: {ex.original}</p>
                        <p className="text-[#122B56] font-bold text-[15px]">Refined: {ex.improved}</p>
                        <p className="text-slate-700">{ex.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* General Feedback */}
          {activeFeedback.mode === 'general' && (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              {activeFeedback.strengths.length > 0 && (
                <div>
                  <h5 className="text-sm font-bold text-slate-600 mb-1.5">Strengths</h5>
                  <ul className="list-disc pl-5 text-base text-slate-800 space-y-1">
                    {activeFeedback.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {activeFeedback.areasToImprove.length > 0 && (
                <div className="space-y-2.5">
                  <h5 className="text-sm font-bold text-slate-600">Areas to Improve</h5>
                  {activeFeedback.areasToImprove.map((a, i) => (
                    <div key={i} className="p-4 rounded-xl border border-slate-200 text-sm space-y-1">
                      <p className="font-bold text-[#122B56] text-[15px]">{a.point}</p>
                      <p className="text-slate-700">{a.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Personalized Next Steps */}
          {activeFeedback.recommendations.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <h5 className="text-sm font-bold text-slate-600">Next Practice Recommendations</h5>
              <ul className="list-disc pl-5 text-base text-slate-800 space-y-1.5">
                {activeFeedback.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Teacher Final Grading & Release Controls */}
      {isTeacher && (
        <div className="border border-slate-200 rounded-2xl bg-white p-6 space-y-4 shadow-xs">
          <h4 className="font-display text-lg font-bold text-[#122B56]">
            Teacher Assessment &amp; Release Controls
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Final Score (out of {submission.maxScore})
              </label>
              <input
                type="number"
                min={0}
                max={submission.maxScore}
                value={teacherScore}
                onChange={(e) => setTeacherScore(e.target.value)}
                placeholder={
                  activeFeedback
                    ? `AI suggests ${activeFeedback.suggestedScores.overallSuggested}`
                    : 'Enter score'
                }
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Ms. Hung&apos;s Comments for Student
              </label>
              <textarea
                rows={3}
                value={teacherComments}
                onChange={(e) => setTeacherComments(e.target.value)}
                placeholder="Write encouraging personal feedback, next goals, or revision instructions..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleReviewAction('save_draft')}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleReviewAction('request_revision')}
              className="px-4 py-2.5 text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Request Revision</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleReviewAction('release')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 whitespace-nowrap shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-[#BAE6FD]" />
              <span>Approve &amp; Release to Student</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
