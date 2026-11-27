export type UserRole = 'teacher' | 'student';

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  username: string;
  studentId?: string;
  avatarUrl?: string;
  needsActivation?: boolean;
  createdAt: string;
}

export interface ClassGroup {
  id: string;
  name: string;
  description: string;
  academicYear: string;
  level: string;
  classCode: string;
  teacherId: string;
  createdAt: string;
}

export interface Enrollment {
  id: string;
  classId: string;
  studentUserId: string;
  status: 'approved' | 'pending';
  joinedAt: string;
}

export interface MaterialItem {
  id: string;
  title: string;
  type: 'document' | 'image' | 'audio' | 'video' | 'zip' | 'other';
  fileName: string;
  mimeType: string;
  fileSize: number;
  url: string;
  downloadable: boolean;
}

export type ExerciseFormat =
  | 'mcq'
  | 'true_false'
  | 'matching'
  | 'fill_blank'
  | 'sentence_order'
  | 'short_answer'
  | 'vocab'
  | 'grammar'
  | 'reading'
  | 'listening';

export interface ExerciseItem {
  id: string;
  format: ExerciseFormat;
  prompt: string;
  contextNote?: string;
  options?: string[];
  pairs?: { left: string; right: string }[];
  correctAnswer?: string;
  explanation?: string;
  points: number;
}

export interface PreClassLesson {
  id: string;
  classId: string;
  title: string;
  description: string;
  objectives: string[];
  deadline: string;
  status: 'draft' | 'published';
  coverImage?: string;
  materials: MaterialItem[];
  exercises: ExerciseItem[];
  externalLinkIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PreClassProgress {
  id: string;
  lessonId: string;
  studentUserId: string;
  completedMaterialIds: string[];
  completedLinkIds: string[];
  exerciseAnswers: Record<string, string>;
  autoScore: number | null;
  maxScore: number;
  completed: boolean;
  submittedAt?: string;
}

export type AssignmentCategory =
  | 'speaking'
  | 'writing'
  | 'reading'
  | 'listening'
  | 'vocabulary'
  | 'grammar'
  | 'project'
  | 'presentation'
  | 'multimedia';

export interface RubricCriterion {
  id: string;
  criterion: string;
  maxPoints: number;
  description: string;
}

export interface RubricAchievementLevel {
  levelName: string;
  minPercent: number;
  maxPercent: number;
  descriptor: string;
}

export interface AIRubricCriterion {
  id: string;
  name: string;
  weightPercent: number;
  description: string;
  levels: RubricAchievementLevel[];
}

export interface AIRubricTemplate {
  id: string;
  title: string;
  category: AssignmentCategory | 'all';
  description: string;
  criteria: AIRubricCriterion[];
  createdAt: string;
  updatedAt: string;
}

export interface RubricBreakdownItem {
  criterionName: string;
  weightPercent: number;
  achievedLevel: string;
  scoreOutOf100: number;
  weightedPoints: number;
  evidenceAndJustification: string;
  nextStep: string;
}

export interface PostClassAssignment {
  id: string;
  classId: string;
  targetStudentIds: string[] | 'all';
  title: string;
  category: AssignmentCategory;
  instructions: string;
  deadline: string;
  requirements: string;
  allowResubmit: boolean;
  aiEnabled: boolean;
  rubricTemplateId?: string;
  rubric: RubricCriterion[];
  supplementaryMaterials: MaterialItem[];
  externalLinkIds: string[];
  status: 'draft' | 'published';
  createdAt: string;
}

export type SubmissionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'late'
  | 'reviewed'
  | 'revision_requested';

export interface AISpeakingFeedback {
  mode: 'speaking';
  overallAssessment: string;
  estimatedCefr: string;
  cefrJustification: string;
  suggestedScores: {
    pronunciation: number;
    fluency: number;
    grammar: number;
    vocabulary: number;
    coherence: number;
    taskCompletion: number;
    overallSuggested: number;
  };
  transcript?: string;
  pronunciationIssues: {
    wordOrSound: string;
    timestamp?: string;
    issue: string;
    tip: string;
  }[];
  grammarCorrections: {
    original: string;
    corrected: string;
    explanation: string;
    timestamp?: string;
  }[];
  vocabularySuggestions: {
    original: string;
    naturalAlternative: string;
    note: string;
  }[];
  fluencyAnalysis: string;
  recommendations: string[];
  rubricTitle?: string;
  rubricBreakdown?: RubricBreakdownItem[];
  generatedAt: string;
}

export interface AIWritingFeedback {
  mode: 'writing';
  overallComments: string;
  estimatedCefr: string;
  suggestedScores: {
    taskAchievement: number;
    coherence: number;
    grammarAccuracy: number;
    vocabularyRange: number;
    sentenceStructure: number;
    spellingPunctuation: number;
    overallSuggested: number;
  };
  strengths: string[];
  errors: {
    category: string;
    originalSentence: string;
    correctedSentence: string;
    explanation: string;
  }[];
  vocabularySuggestions: {
    originalWord: string;
    betterAlternatives: string[];
    reason: string;
  }[];
  improvedExamples: {
    original: string;
    improved: string;
    note: string;
  }[];
  recommendations: string[];
  rubricTitle?: string;
  rubricBreakdown?: RubricBreakdownItem[];
  generatedAt: string;
}

export interface AIGeneralFeedback {
  mode: 'general';
  overallComments: string;
  suggestedScores: {
    comprehension: number;
    accuracy: number;
    languageUse: number;
    overallSuggested: number;
  };
  strengths: string[];
  areasToImprove: {
    point: string;
    suggestion: string;
  }[];
  recommendations: string[];
  rubricTitle?: string;
  rubricBreakdown?: RubricBreakdownItem[];
  generatedAt: string;
}

export type AIFeedbackPayload = AISpeakingFeedback | AIWritingFeedback | AIGeneralFeedback;

export interface SubmissionVersion {
  versionNumber: number;
  textContent?: string;
  wordCount?: number;
  transcript?: string;
  mediaFiles: MaterialItem[];
  savedAt: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentUserId: string;
  classId: string;
  status: SubmissionStatus;
  textContent?: string;
  wordCount?: number;
  transcript?: string;
  mediaFiles: MaterialItem[];
  completedLinkIds?: string[];
  submittedAt?: string;
  updatedAt: string;
  versions: SubmissionVersion[];
  teacherScore?: number;
  maxScore: number;
  teacherComments?: string;
  aiFeedbackDraft?: AIFeedbackPayload;
  aiFeedbackReleased?: AIFeedbackPayload;
  aiReleasedToStudent: boolean;
  reviewedAt?: string;
}

export type LinkSkill =
  | 'Listening'
  | 'Speaking'
  | 'Reading'
  | 'Writing'
  | 'Grammar'
  | 'Vocabulary'
  | 'General';

export interface ExternalLinkResource {
  id: string;
  title: string;
  url: string;
  description: string;
  platformType: string;
  domain: string;
  thumbnailUrl?: string;
  embedUrl?: string;
  canEmbed: boolean;
  categorySkill: LinkSkill;
  folder?: string;
  tags: string[];
  inLibrary: boolean;
  classId?: string;
  attachTo?: 'pre_class' | 'post_class' | 'library';
  targetId?: string;
  visibleToStudents: boolean;
  availableFrom?: string;
  availableUntil?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'pre_class' | 'post_class' | 'submission' | 'feedback' | 'revision' | 'class' | 'deadline';
  relatedView?: string;
  read: boolean;
  createdAt: string;
}

export type ActivityEventType =
  | 'pre_class_completed'
  | 'post_class_submitted'
  | 'ai_feedback_generated'
  | 'ai_feedback_released';

export interface ActivityEvent {
  id: string;
  eventType: ActivityEventType;
  classId: string;
  className: string;
  studentUserId: string;
  studentName: string;
  assignmentType: 'pre_class' | AssignmentCategory;
  targetId: string;
  targetTitle: string;
  summary: string;
  scoreDisplay?: string;
  createdAt: string;
}

export type AccentTheme = 'navy' | 'ocean' | 'emerald' | 'indigo';

export interface SiteDesignConfig {
  siteTitle: string;
  siteTagline: string;
  heroKicker: string;
  heroHeadline: string;
  heroSubheading: string;
  preClassSubheading: string;
  postClassSubheading: string;
  heroImageUrl: string;
  teacherAvatarUrl: string;
  wallpaperType: 'solid' | 'pattern' | 'image';
  wallpaperColor: string;
  wallpaperImageUrl?: string;
  wallpaperOpacity: number;
  accentTheme: AccentTheme;
  updatedAt: string;
}

export interface WorkspaceSnapshot {
  user: User;
  classes: ClassGroup[];
  enrollments: Enrollment[];
  students: User[];
  preClassLessons: PreClassLesson[];
  preClassProgress: PreClassProgress[];
  postClassAssignments: PostClassAssignment[];
  submissions: Submission[];
  externalLinks: ExternalLinkResource[];
  notifications: NotificationItem[];
  activityFeed: ActivityEvent[];
  rubricTemplates: AIRubricTemplate[];
  siteDesign: SiteDesignConfig;
}
