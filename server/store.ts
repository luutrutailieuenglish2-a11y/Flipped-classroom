import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AIRubricTemplate,
  ActivityEvent,
  ClassGroup,
  Enrollment,
  ExternalLinkResource,
  NotificationItem,
  PostClassAssignment,
  PreClassLesson,
  PreClassProgress,
  SiteDesignConfig,
  Submission,
  User,
} from '../src/types.ts';
import { parseAndValidateExternalUrl } from './linkParser.ts';

export interface StoredUser extends User {
  passwordHash: string | null;
}

export interface ClassroomDB {
  users: StoredUser[];
  classes: ClassGroup[];
  enrollments: Enrollment[];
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

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DB_FILE = path.join(DATA_DIR, 'classroom.json');
const MIGRATION_FLAG = path.join(DATA_DIR, '.supabase_migrated');

export function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function createDefaultSiteDesign(): SiteDesignConfig {
  return {
    siteTitle: "Ms. Hung's English Class",
    siteTagline: 'Flipped ESL Studio',
    heroKicker: 'Flipped Classroom ESL & EFL Learning Hub',
    heroHeadline: 'Prepare before class, practice deeply after class.',
    heroSubheading:
      'Watch curated lessons before class, record authentic speaking tasks, and grow with personalized AI and teacher feedback.',
    preClassSubheading: 'PRE-CLASS: Get Ready Before Class',
    postClassSubheading: 'POST-CLASS: Practise and Improve',
    heroImageUrl: '/src/assets/images/hero_classroom_banner_1795750051047.jpg',
    teacherAvatarUrl: '/src/assets/images/ms_hung_avatar_1795750050453.jpg',
    wallpaperType: 'solid',
    wallpaperColor: '#F2F7FF',
    wallpaperImageUrl: '',
    wallpaperOpacity: 0.14,
    accentTheme: 'navy',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultRubrics(): AIRubricTemplate[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'rubric_tpl_speaking',
      title: 'ESL Communicative Speaking Rubric',
      category: 'speaking',
      description:
        'Evaluates spoken clarity, natural pacing, grammatical accuracy, and task achievement for short pitches and discussions.',
      criteria: [
        {
          id: 'rc_sp_1',
          name: 'Pronunciation & Intonation',
          weightPercent: 25,
          description: 'Word stress, final consonants, and natural sentence rhythm.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Consistently clear articulation, accurate word stress, and expressive intonation.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Easily understood with only occasional minor stress or sound slips.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Generally intelligible, though repeated sound omissions require listener effort.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Frequent pronunciation breakdowns make meaning difficult to follow.' },
          ],
        },
        {
          id: 'rc_sp_2',
          name: 'Fluency & Coherence',
          weightPercent: 25,
          description: 'Smoothness of delivery, minimal hesitation, and logical linking.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Natural pace with confident signposting and rare self-correction.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Maintains steady flow with brief natural pauses to organize ideas.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Noticeable pauses or filler words when forming longer sentences.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Fragmented speech with frequent stops and limited linking.' },
          ],
        },
        {
          id: 'rc_sp_3',
          name: 'Grammar & Vocabulary Control',
          weightPercent: 25,
          description: 'Accurate verb tenses, collocations, and unit vocabulary usage.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Rich, natural collocations and accurate mix of simple and complex clauses.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Appropriate topic vocabulary with only minor grammatical slips.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Relies on basic structures; recurring tense or agreement errors.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Limited vocabulary and frequent errors obscure intended meaning.' },
          ],
        },
        {
          id: 'rc_sp_4',
          name: 'Task Completion',
          weightPercent: 25,
          description: 'Fully addresses all prompt parts within the target time.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Addresses every prompt requirement with concrete, engaging examples.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Covers all main prompt points clearly.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Addresses most points but leaves one aspect underdeveloped.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Misses key prompt questions or ends far below target length.' },
          ],
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rubric_tpl_writing',
      title: 'Academic & Opinion Writing Rubric',
      category: 'writing',
      description:
        'Measures thesis clarity, paragraph cohesion, grammatical range, and lexical precision while preserving student voice.',
      criteria: [
        {
          id: 'rc_wr_1',
          name: 'Task Achievement & Ideas',
          weightPercent: 30,
          description: 'Clear position, relevant supporting examples, and target word count.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Insightful thesis and well-developed supporting reasons meeting target length.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Clear stance with relevant examples supporting each main point.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Identifiable main idea, though support is brief or slightly repetitive.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Unclear stance or off-topic details below required length.' },
          ],
        },
        {
          id: 'rc_wr_2',
          name: 'Coherence & Cohesion',
          weightPercent: 25,
          description: 'Logical paragraph progression and natural transition signals.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Seamless paragraph unity and varied linking devices used naturally.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Clear paragraph structure with accurate transitions.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Basic sequencing; transitions occasionally feel mechanical.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Ideas appear disconnected without clear paragraph flow.' },
          ],
        },
        {
          id: 'rc_wr_3',
          name: 'Grammatical Range & Accuracy',
          weightPercent: 25,
          description: 'Control of complex sentences, tense consistency, and punctuation.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Consistent accuracy across complex clauses with virtually no slips.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Good sentence variety with occasional non-intrusive errors.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Simple structures mostly accurate; complex clauses show recurring errors.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Frequent grammar and punctuation errors impede comprehension.' },
          ],
        },
        {
          id: 'rc_wr_4',
          name: 'Lexical Resource',
          weightPercent: 20,
          description: 'Precision, collocations, and appropriate register.',
          levels: [
            { levelName: 'Exemplary', minPercent: 90, maxPercent: 100, descriptor: 'Precise academic/descriptive vocabulary and natural collocations.' },
            { levelName: 'Proficient', minPercent: 75, maxPercent: 89, descriptor: 'Effective vocabulary range with occasional awkward word choice.' },
            { levelName: 'Developing', minPercent: 60, maxPercent: 74, descriptor: 'Adequate everyday words; some repetition.' },
            { levelName: 'Emerging', minPercent: 0, maxPercent: 59, descriptor: 'Very limited word range with frequent spelling/meaning errors.' },
          ],
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

// ---------------------------------------------------------------------------
// SUPABASE CLIENT (server-side, service role key bypasses RLS)
// ---------------------------------------------------------------------------

let supabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient {
  if (supabase) return supabase;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) {
    throw new Error('SUPABASE_URL is not configured. Add it to the .env file.');
  }
  if (!serviceKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is not configured. Add the service role key to the .env file. ' +
        'It is required for the Express server to securely access the database. ' +
        'Find it in your Supabase project settings under API > service_role key.'
    );
  }
  supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabase;
}

// ---------------------------------------------------------------------------
// CAMELCASE <-> SNAKE_CASE MAPPING
// ---------------------------------------------------------------------------

type DbRow = Record<string, any>;

function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}
function snakeToCamel(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

function toDbRow(obj: Record<string, any>, columnMap: Record<string, string>): DbRow {
  const row: DbRow = {};
  for (const [camelKey, snakeKey] of Object.entries(columnMap)) {
    if (camelKey in obj) {
      row[snakeKey] = obj[camelKey];
    }
  }
  return row;
}

function fromDbRow(row: DbRow, columnMap: Record<string, string>): Record<string, any> {
  const obj: Record<string, any> = {};
  for (const [camelKey, snakeKey] of Object.entries(columnMap)) {
    if (snakeKey in row) {
      obj[camelKey] = row[snakeKey];
    }
  }
  return obj;
}

// Column mappings: camelCase TS field → snake_case DB column
const COL_USERS: Record<string, string> = {
  id: 'id', role: 'role', name: 'name', email: 'email', username: 'username',
  studentId: 'student_id', avatarUrl: 'avatar_url', passwordHash: 'password_hash',
  needsActivation: 'needs_activation', createdAt: 'created_at',
};
const COL_CLASSES: Record<string, string> = {
  id: 'id', name: 'name', description: 'description', academicYear: 'academic_year',
  level: 'level', classCode: 'class_code', teacherId: 'teacher_id', createdAt: 'created_at',
};
const COL_ENROLLMENTS: Record<string, string> = {
  id: 'id', classId: 'class_id', studentUserId: 'student_user_id',
  status: 'status', joinedAt: 'joined_at',
};
const COL_PRE_CLASS_LESSONS: Record<string, string> = {
  id: 'id', classId: 'class_id', title: 'title', description: 'description',
  objectives: 'objectives', deadline: 'deadline', status: 'status', coverImage: 'cover_image',
  materials: 'materials', exercises: 'exercises', externalLinkIds: 'external_link_ids',
  createdAt: 'created_at', updatedAt: 'updated_at',
};
const COL_PRE_CLASS_PROGRESS: Record<string, string> = {
  id: 'id', lessonId: 'lesson_id', studentUserId: 'student_user_id',
  completedMaterialIds: 'completed_material_ids', completedLinkIds: 'completed_link_ids',
  exerciseAnswers: 'exercise_answers', autoScore: 'auto_score', maxScore: 'max_score',
  completed: 'completed', submittedAt: 'submitted_at',
};
const COL_POST_CLASS_ASSIGNMENTS: Record<string, string> = {
  id: 'id', classId: 'class_id', targetStudentIds: 'target_student_ids',
  title: 'title', category: 'category', instructions: 'instructions',
  deadline: 'deadline', requirements: 'requirements', allowResubmit: 'allow_resubmit',
  aiEnabled: 'ai_enabled', rubricTemplateId: 'rubric_template_id', rubric: 'rubric',
  supplementaryMaterials: 'supplementary_materials', externalLinkIds: 'external_link_ids',
  status: 'status', createdAt: 'created_at',
};
const COL_SUBMISSIONS: Record<string, string> = {
  id: 'id', assignmentId: 'assignment_id', studentUserId: 'student_user_id',
  classId: 'class_id', status: 'status', textContent: 'text_content', wordCount: 'word_count',
  transcript: 'transcript', mediaFiles: 'media_files', completedLinkIds: 'completed_link_ids',
  submittedAt: 'submitted_at', updatedAt: 'updated_at', versions: 'versions',
  teacherScore: 'teacher_score', maxScore: 'max_score', teacherComments: 'teacher_comments',
  aiFeedbackDraft: 'ai_feedback_draft', aiFeedbackReleased: 'ai_feedback_released',
  aiReleasedToStudent: 'ai_released_to_student', reviewedAt: 'reviewed_at',
};
const COL_EXTERNAL_LINKS: Record<string, string> = {
  id: 'id', title: 'title', url: 'url', description: 'description',
  platformType: 'platform_type', domain: 'domain', thumbnailUrl: 'thumbnail_url',
  embedUrl: 'embed_url', canEmbed: 'can_embed', categorySkill: 'category_skill',
  folder: 'folder', tags: 'tags', inLibrary: 'in_library', classId: 'class_id',
  attachTo: 'attach_to', targetId: 'target_id', visibleToStudents: 'visible_to_students',
  availableFrom: 'available_from', availableUntil: 'available_until', createdAt: 'created_at',
};
const COL_NOTIFICATIONS: Record<string, string> = {
  id: 'id', userId: 'user_id', title: 'title', message: 'message',
  type: 'type', relatedView: 'related_view', read: 'read', createdAt: 'created_at',
};
const COL_ACTIVITY_FEED: Record<string, string> = {
  id: 'id', eventType: 'event_type', classId: 'class_id', className: 'class_name',
  studentUserId: 'student_user_id', studentName: 'student_name',
  assignmentType: 'assignment_type', targetId: 'target_id', targetTitle: 'target_title',
  summary: 'summary', scoreDisplay: 'score_display', createdAt: 'created_at',
};
const COL_RUBRIC_TEMPLATES: Record<string, string> = {
  id: 'id', title: 'title', category: 'category', description: 'description',
  criteria: 'criteria', createdAt: 'created_at', updatedAt: 'updated_at',
};
const COL_SITE_DESIGN: Record<string, string> = {
  siteTitle: 'site_title', siteTagline: 'site_tagline', heroKicker: 'hero_kicker',
  heroHeadline: 'hero_headline', heroSubheading: 'hero_subheading',
  preClassSubheading: 'pre_class_subheading', postClassSubheading: 'post_class_subheading',
  heroImageUrl: 'hero_image_url', teacherAvatarUrl: 'teacher_avatar_url',
  wallpaperType: 'wallpaper_type', wallpaperColor: 'wallpaper_color',
  wallpaperImageUrl: 'wallpaper_image_url', wallpaperOpacity: 'wallpaper_opacity',
  accentTheme: 'accent_theme', updatedAt: 'updated_at',
};

// ---------------------------------------------------------------------------
// LOAD FROM SUPABASE
// ---------------------------------------------------------------------------

async function loadTable<T extends Record<string, any>>(
  table: string,
  columnMap: Record<string, string>,
  transform?: (row: Record<string, any>) => Record<string, any>
): Promise<T[]> {
  const sb = getSupabase();
  const { data, error } = await sb.from(table).select('*');
  if (error) {
    throw new Error(`Failed to load ${table}: ${error.message}`);
  }
  if (!data || data.length === 0) return [];
  return data.map((row: DbRow) => {
    const obj = fromDbRow(row, columnMap);
    return (transform ? transform(obj) : obj) as T;
  });
}

function isoOrNull(v: any): string | undefined {
  if (v === null || v === undefined) return undefined;
  return typeof v === 'string' ? v : new Date(v).toISOString();
}

function numOrNull(v: any): number | null {
  if (v === null || v === undefined) return null;
  return Number(v);
}

function toBool(v: any, fallback = false): boolean {
  if (v === null || v === undefined) return fallback;
  return Boolean(v);
}

// Transform functions normalize DB types back to the TS interface shapes
function transformUser(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  o.needsActivation = toBool(o.needsActivation, true);
  if (o.studentId === null) o.studentId = undefined;
  if (o.avatarUrl === null) o.avatarUrl = undefined;
  if (o.passwordHash === null) o.passwordHash = null;
  return o;
}
function transformClass(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  return o;
}
function transformEnrollment(o: Record<string, any>): Record<string, any> {
  o.joinedAt = isoOrNull(o.joinedAt) || new Date().toISOString();
  return o;
}
function transformPreClassLesson(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  o.updatedAt = isoOrNull(o.updatedAt) || new Date().toISOString();
  o.deadline = isoOrNull(o.deadline);
  if (o.coverImage === null) o.coverImage = undefined;
  return o;
}
function transformPreClassProgress(o: Record<string, any>): Record<string, any> {
  o.submittedAt = isoOrNull(o.submittedAt);
  o.autoScore = numOrNull(o.autoScore);
  return o;
}
function transformPostClassAssignment(o: Record<string, any>): Record<string, any> {
  o.deadline = isoOrNull(o.deadline);
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  if (o.rubricTemplateId === null) o.rubricTemplateId = undefined;
  return o;
}
function transformSubmission(o: Record<string, any>): Record<string, any> {
  o.submittedAt = isoOrNull(o.submittedAt);
  o.updatedAt = isoOrNull(o.updatedAt) || new Date().toISOString();
  o.reviewedAt = isoOrNull(o.reviewedAt);
  o.teacherScore = numOrNull(o.teacherScore) ?? undefined;
  if (o.teacherComments === null) o.teacherComments = undefined;
  if (o.textContent === null) o.textContent = undefined;
  if (o.transcript === null) o.transcript = undefined;
  if (o.wordCount === null) o.wordCount = undefined;
  if (o.completedLinkIds === null) o.completedLinkIds = undefined;
  if (o.aiFeedbackDraft === null) o.aiFeedbackDraft = undefined;
  if (o.aiFeedbackReleased === null) o.aiFeedbackReleased = undefined;
  return o;
}
function transformExternalLink(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  o.availableFrom = isoOrNull(o.availableFrom);
  o.availableUntil = isoOrNull(o.availableUntil);
  if (o.thumbnailUrl === null) o.thumbnailUrl = undefined;
  if (o.embedUrl === null) o.embedUrl = undefined;
  if (o.classId === null) o.classId = undefined;
  if (o.attachTo === null) o.attachTo = undefined;
  if (o.targetId === null) o.targetId = undefined;
  if (o.folder === null) o.folder = undefined;
  return o;
}
function transformNotification(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  if (o.relatedView === null) o.relatedView = undefined;
  return o;
}
function transformActivityEvent(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  if (o.scoreDisplay === null) o.scoreDisplay = undefined;
  return o;
}
function transformRubricTemplate(o: Record<string, any>): Record<string, any> {
  o.createdAt = isoOrNull(o.createdAt) || new Date().toISOString();
  o.updatedAt = isoOrNull(o.updatedAt) || new Date().toISOString();
  return o;
}
function transformSiteDesign(o: Record<string, any>): Record<string, any> {
  o.updatedAt = isoOrNull(o.updatedAt) || new Date().toISOString();
  o.wallpaperOpacity = Number(o.wallpaperOpacity);
  if (o.wallpaperImageUrl === null || o.wallpaperImageUrl === '') o.wallpaperImageUrl = '';
  return o;
}

async function loadFromSupabase(): Promise<ClassroomDB> {
  const [
    users, classes, enrollments, preClassLessons, preClassProgress,
    postClassAssignments, submissions, externalLinks, notifications,
    activityFeed, rubricTemplates,
  ] = await Promise.all([
    loadTable('users', COL_USERS, transformUser),
    loadTable('classes', COL_CLASSES, transformClass),
    loadTable('enrollments', COL_ENROLLMENTS, transformEnrollment),
    loadTable('pre_class_lessons', COL_PRE_CLASS_LESSONS, transformPreClassLesson),
    loadTable('pre_class_progress', COL_PRE_CLASS_PROGRESS, transformPreClassProgress),
    loadTable('post_class_assignments', COL_POST_CLASS_ASSIGNMENTS, transformPostClassAssignment),
    loadTable('submissions', COL_SUBMISSIONS, transformSubmission),
    loadTable('external_links', COL_EXTERNAL_LINKS, transformExternalLink),
    loadTable('notifications', COL_NOTIFICATIONS, transformNotification),
    loadTable('activity_feed', COL_ACTIVITY_FEED, transformActivityEvent),
    loadTable('rubric_templates', COL_RUBRIC_TEMPLATES, transformRubricTemplate),
  ]);

  // site_design is a single-row table
  const sb = getSupabase();
  const { data: sdRow, error: sdErr } = await sb.from('site_design').select('*').eq('id', 1).maybeSingle();
  if (sdErr) throw new Error(`Failed to load site_design: ${sdErr.message}`);

  let siteDesign: SiteDesignConfig;
  if (sdRow) {
    siteDesign = transformSiteDesign(fromDbRow(sdRow, COL_SITE_DESIGN)) as unknown as SiteDesignConfig;
  } else {
    siteDesign = createDefaultSiteDesign();
    await sb.from('site_design').insert({
      id: 1,
      ...toDbRow(siteDesign as Record<string, any>, COL_SITE_DESIGN),
    });
  }

  return {
    users: users as StoredUser[],
    classes: classes as ClassGroup[],
    enrollments: enrollments as Enrollment[],
    preClassLessons: preClassLessons as PreClassLesson[],
    preClassProgress: preClassProgress as PreClassProgress[],
    postClassAssignments: postClassAssignments as PostClassAssignment[],
    submissions: submissions as Submission[],
    externalLinks: externalLinks as ExternalLinkResource[],
    notifications: notifications as NotificationItem[],
    activityFeed: activityFeed as ActivityEvent[],
    rubricTemplates: rubricTemplates as AIRubricTemplate[],
    siteDesign,
  };
}

// ---------------------------------------------------------------------------
// PERSIST TO SUPABASE (upsert entire state)
// ---------------------------------------------------------------------------

async function persistTable(
  table: string,
  rows: Record<string, any>[],
  columnMap: Record<string, string>
): Promise<void> {
  const sb = getSupabase();
  if (rows.length === 0) {
    // Delete all rows in the table
    const { error } = await sb.from(table).delete().neq('id', '__impossible__');
    if (error) throw new Error(`Failed to clear ${table}: ${error.message}`);
    return;
  }
  const dbRows = rows.map((r) => toDbRow(r, columnMap));
  const { error } = await sb.from(table).upsert(dbRows, { onConflict: 'id' });
  if (error) throw new Error(`Failed to upsert ${table}: ${error.message}`);

  // Delete rows that are no longer in the set
  const ids = rows.map((r) => r.id);
  const { error: delErr } = await sb.from(table).delete().not('id', 'in', `(${ids.map((id) => `'${id}'`).join(',')})`);
  if (delErr) throw new Error(`Failed to cleanup ${table}: ${delErr.message}`);
}

async function persistToSupabase(db: ClassroomDB): Promise<void> {
  const sb = getSupabase();

  await Promise.all([
    persistTable('users', db.users as Record<string, any>[], COL_USERS),
    persistTable('classes', db.classes as Record<string, any>[], COL_CLASSES),
    persistTable('enrollments', db.enrollments as Record<string, any>[], COL_ENROLLMENTS),
    persistTable('pre_class_lessons', db.preClassLessons as Record<string, any>[], COL_PRE_CLASS_LESSONS),
    persistTable('pre_class_progress', db.preClassProgress as Record<string, any>[], COL_PRE_CLASS_PROGRESS),
    persistTable('post_class_assignments', db.postClassAssignments as Record<string, any>[], COL_POST_CLASS_ASSIGNMENTS),
    persistTable('submissions', db.submissions as Record<string, any>[], COL_SUBMISSIONS),
    persistTable('external_links', db.externalLinks as Record<string, any>[], COL_EXTERNAL_LINKS),
    persistTable('notifications', db.notifications as Record<string, any>[], COL_NOTIFICATIONS),
    persistTable('activity_feed', db.activityFeed as Record<string, any>[], COL_ACTIVITY_FEED),
    persistTable('rubric_templates', db.rubricTemplates as Record<string, any>[], COL_RUBRIC_TEMPLATES),
  ]);

  // site_design — single row upsert
  const sdRow = { id: 1, ...toDbRow(db.siteDesign as Record<string, any>, COL_SITE_DESIGN) };
  const { error: sdErr } = await sb.from('site_design').upsert(sdRow, { onConflict: 'id' });
  if (sdErr) throw new Error(`Failed to upsert site_design: ${sdErr.message}`);
}

// ---------------------------------------------------------------------------
// JSON → SUPABASE ONE-TIME MIGRATION
// ---------------------------------------------------------------------------

async function migrateJsonIfNeeded(): Promise<boolean> {
  if (fs.existsSync(MIGRATION_FLAG)) return false;
  if (!fs.existsSync(DB_FILE)) return false;

  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Partial<ClassroomDB>;

  // Check if Supabase already has data (don't overwrite existing)
  const sb = getSupabase();
  const { count } = await sb.from('users').select('*', { count: 'exact', head: true });
  if (count && count > 0) {
    // Database already has data — mark as migrated, skip import
    fs.writeFileSync(MIGRATION_FLAG, new Date().toISOString());
    return false;
  }

  // Build the full DB object from JSON
  const db: ClassroomDB = {
    users: parsed.users || [],
    classes: parsed.classes || [],
    enrollments: parsed.enrollments || [],
    preClassLessons: parsed.preClassLessons || [],
    preClassProgress: parsed.preClassProgress || [],
    postClassAssignments: parsed.postClassAssignments || [],
    submissions: parsed.submissions || [],
    externalLinks: parsed.externalLinks || [],
    notifications: parsed.notifications || [],
    activityFeed: parsed.activityFeed || [],
    rubricTemplates: parsed.rubricTemplates || createDefaultRubrics(),
    siteDesign: parsed.siteDesign || createDefaultSiteDesign(),
  };

  await persistToSupabase(db);
  fs.writeFileSync(MIGRATION_FLAG, new Date().toISOString());
  console.log(`[migration] Imported ${db.users.length} users, ${db.classes.length} classes, ${db.submissions.length} submissions from JSON to Supabase.`);
  return true;
}

// ---------------------------------------------------------------------------
// PUBLIC API — same interface as the old JSON-file store
// ---------------------------------------------------------------------------

let cachedDb: ClassroomDB | null = null;
let loadPromise: Promise<ClassroomDB> | null = null;

export async function readDB(): Promise<ClassroomDB> {
  if (cachedDb) return cachedDb;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    ensureDirectories();
    try {
      // Migrate JSON data on first run if needed
      await migrateJsonIfNeeded();
      // Load everything from Supabase
      cachedDb = await loadFromSupabase();
    } catch (err) {
      loadPromise = null;
      throw err;
    }
    loadPromise = null;
    return cachedDb;
  })();

  return loadPromise;
}

export async function writeDB(db: ClassroomDB): Promise<void> {
  cachedDb = db;
  await persistToSupabase(db);
}

export function sanitizeUser(u: StoredUser): User {
  const { passwordHash: _ignored, ...rest } = u;
  return rest;
}

export function addNotification(
  db: ClassroomDB,
  userId: string,
  title: string,
  message: string,
  type: NotificationItem['type'],
  relatedView?: string
) {
  db.notifications.unshift({
    id: uid('not'),
    userId,
    title,
    message,
    type,
    relatedView,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

export function recordActivityEvent(
  db: ClassroomDB,
  event: Omit<ActivityEvent, 'id' | 'createdAt'>
): ActivityEvent {
  const fullEvent: ActivityEvent = {
    ...event,
    id: uid('act'),
    createdAt: new Date().toISOString(),
  };
  db.activityFeed.unshift(fullEvent);
  if (db.activityFeed.length > 200) {
    db.activityFeed = db.activityFeed.slice(0, 200);
  }
  return fullEvent;
}

// ---------------------------------------------------------------------------
// SEED DATA HELPERS (used by store initialization, kept for compatibility)
// ---------------------------------------------------------------------------

function buildLink(
  id: string,
  title: string,
  rawUrl: string,
  description: string,
  categorySkill: ExternalLinkResource['categorySkill'],
  options: Partial<ExternalLinkResource> = {}
): ExternalLinkResource {
  const meta = parseAndValidateExternalUrl(rawUrl);
  return {
    id,
    title,
    url: meta.normalizedUrl || rawUrl,
    description,
    platformType: meta.platformType,
    domain: meta.domain,
    thumbnailUrl: meta.thumbnailUrl,
    embedUrl: meta.embedUrl,
    canEmbed: meta.canEmbed,
    categorySkill,
    folder: options.folder || 'Core Curriculum',
    tags: options.tags || [],
    inLibrary: options.inLibrary ?? true,
    classId: options.classId,
    attachTo: options.attachTo,
    targetId: options.targetId,
    visibleToStudents: options.visibleToStudents ?? true,
    availableFrom: options.availableFrom,
    availableUntil: options.availableUntil,
    createdAt: options.createdAt || new Date().toISOString(),
  };
}

export { buildLink };
