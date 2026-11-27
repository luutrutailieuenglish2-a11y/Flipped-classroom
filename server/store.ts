import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Consistently clear articulation, accurate word stress, and expressive intonation.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Easily understood with only occasional minor stress or sound slips.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Generally intelligible, though repeated sound omissions require listener effort.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Frequent pronunciation breakdowns make meaning difficult to follow.',
            },
          ],
        },
        {
          id: 'rc_sp_2',
          name: 'Fluency & Coherence',
          weightPercent: 25,
          description: 'Smoothness of delivery, minimal hesitation, and logical linking.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Natural pace with confident signposting and rare self-correction.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Maintains steady flow with brief natural pauses to organize ideas.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Noticeable pauses or filler words when forming longer sentences.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Fragmented speech with frequent stops and limited linking.',
            },
          ],
        },
        {
          id: 'rc_sp_3',
          name: 'Grammar & Vocabulary Control',
          weightPercent: 25,
          description: 'Accurate verb tenses, collocations, and unit vocabulary usage.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Rich, natural collocations and accurate mix of simple and complex clauses.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Appropriate topic vocabulary with only minor grammatical slips.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Relies on basic structures; recurring tense or agreement errors.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Limited vocabulary and frequent errors obscure intended meaning.',
            },
          ],
        },
        {
          id: 'rc_sp_4',
          name: 'Task Completion',
          weightPercent: 25,
          description: 'Fully addresses all prompt parts within the target time.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Addresses every prompt requirement with concrete, engaging examples.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Covers all main prompt points clearly.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Addresses most points but leaves one aspect underdeveloped.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Misses key prompt questions or ends far below target length.',
            },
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
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Insightful thesis and well-developed supporting reasons meeting target length.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Clear stance with relevant examples supporting each main point.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Identifiable main idea, though support is brief or slightly repetitive.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Unclear stance or off-topic details below required length.',
            },
          ],
        },
        {
          id: 'rc_wr_2',
          name: 'Coherence & Cohesion',
          weightPercent: 25,
          description: 'Logical paragraph progression and natural transition signals.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Seamless paragraph unity and varied linking devices used naturally.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Clear paragraph structure with accurate transitions.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Basic sequencing; transitions occasionally feel mechanical.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Ideas appear disconnected without clear paragraph flow.',
            },
          ],
        },
        {
          id: 'rc_wr_3',
          name: 'Grammatical Range & Accuracy',
          weightPercent: 25,
          description: 'Control of complex sentences, tense consistency, and punctuation.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Consistent accuracy across complex clauses with virtually no slips.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Good sentence variety with occasional non-intrusive errors.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Simple structures mostly accurate; complex clauses show recurring errors.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Frequent grammar and punctuation errors impede comprehension.',
            },
          ],
        },
        {
          id: 'rc_wr_4',
          name: 'Lexical Resource',
          weightPercent: 20,
          description: 'Precision, collocations, and appropriate register.',
          levels: [
            {
              levelName: 'Exemplary',
              minPercent: 90,
              maxPercent: 100,
              descriptor: 'Precise academic/descriptive vocabulary and natural collocations.',
            },
            {
              levelName: 'Proficient',
              minPercent: 75,
              maxPercent: 89,
              descriptor: 'Effective vocabulary range with occasional awkward word choice.',
            },
            {
              levelName: 'Developing',
              minPercent: 60,
              maxPercent: 74,
              descriptor: 'Adequate everyday words; some repetition.',
            },
            {
              levelName: 'Emerging',
              minPercent: 0,
              maxPercent: 59,
              descriptor: 'Very limited word range with frequent spelling/meaning errors.',
            },
          ],
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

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

function createSeedDatabase(): ClassroomDB {
  const now = Date.now();
  const daysFromNow = (d: number) => new Date(now + d * 86400000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

  const teacher: StoredUser = {
    id: 'usr_teacher_hung',
    role: 'teacher',
    name: 'Ms. Nguyen Tran Lam Hung',
    email: 'ms.hung@englishclass.edu',
    username: 'mshung',
    avatarUrl: '/src/assets/images/ms_hung_avatar_1795750050453.jpg',
    passwordHash: null,
    needsActivation: true,
    createdAt: daysAgo(60),
  };

  const students: StoredUser[] = [
    {
      id: 'usr_stu_1',
      role: 'student',
      name: 'Nguyen Minh Anh',
      email: 'anh.nguyen@student.edu',
      username: 'minhanh103',
      studentId: 'HS10301',
      passwordHash: null,
      needsActivation: true,
      createdAt: daysAgo(45),
    },
    {
      id: 'usr_stu_2',
      role: 'student',
      name: 'Tran Gia Bao',
      email: 'bao.tran@student.edu',
      username: 'giabao103',
      studentId: 'HS10302',
      passwordHash: null,
      needsActivation: true,
      createdAt: daysAgo(45),
    },
    {
      id: 'usr_stu_3',
      role: 'student',
      name: 'Vo Khanh Linh',
      email: 'linh.vo@student.edu',
      username: 'khanhlinh103',
      studentId: 'HS10303',
      passwordHash: null,
      needsActivation: true,
      createdAt: daysAgo(40),
    },
    {
      id: 'usr_stu_4',
      role: 'student',
      name: 'Le Thao Vy',
      email: 'vy.le@student.edu',
      username: 'thaovy111',
      studentId: 'HS11101',
      passwordHash: null,
      needsActivation: true,
      createdAt: daysAgo(38),
    },
    {
      id: 'usr_stu_5',
      role: 'student',
      name: 'Pham Duc Huy',
      email: 'huy.pham@student.edu',
      username: 'duchuy111',
      studentId: 'HS11102',
      passwordHash: null,
      needsActivation: true,
      createdAt: daysAgo(35),
    },
  ];

  const classes: ClassGroup[] = [
    {
      id: 'cls_10_3',
      name: 'Class 10/3',
      description: 'Flipped ESL foundation focused on communicative fluency, everyday idioms, and paragraph organization.',
      academicYear: '2026–2027',
      level: 'B1 Intermediate',
      classCode: 'HUNG103',
      teacherId: teacher.id,
      createdAt: daysAgo(55),
    },
    {
      id: 'cls_11_1',
      name: 'Class 11/1',
      description: 'Academic English writing, persuasive speaking, and critical reading for upper-secondary learners.',
      academicYear: '2026–2027',
      level: 'B2 Upper-Intermediate',
      classCode: 'HUNG111',
      teacherId: teacher.id,
      createdAt: daysAgo(50),
    },
    {
      id: 'cls_club',
      name: 'English Club',
      description: 'Weekly storytelling, debate circles, and pronunciation workshops in an encouraging peer community.',
      academicYear: '2026–2027',
      level: 'Mixed Levels (A2–C1)',
      classCode: 'HUNGCLUB',
      teacherId: teacher.id,
      createdAt: daysAgo(42),
    },
  ];

  const enrollments: Enrollment[] = [
    { id: 'enr_1', classId: 'cls_10_3', studentUserId: 'usr_stu_1', status: 'approved', joinedAt: daysAgo(44) },
    { id: 'enr_2', classId: 'cls_10_3', studentUserId: 'usr_stu_2', status: 'approved', joinedAt: daysAgo(44) },
    { id: 'enr_3', classId: 'cls_10_3', studentUserId: 'usr_stu_3', status: 'approved', joinedAt: daysAgo(39) },
    { id: 'enr_4', classId: 'cls_11_1', studentUserId: 'usr_stu_4', status: 'approved', joinedAt: daysAgo(37) },
    { id: 'enr_5', classId: 'cls_11_1', studentUserId: 'usr_stu_5', status: 'approved', joinedAt: daysAgo(34) },
    { id: 'enr_6', classId: 'cls_club', studentUserId: 'usr_stu_1', status: 'approved', joinedAt: daysAgo(25) },
    { id: 'enr_7', classId: 'cls_club', studentUserId: 'usr_stu_4', status: 'approved', joinedAt: daysAgo(25) },
  ];

  const externalLinks: ExternalLinkResource[] = [
    buildLink(
      'lnk_1',
      'Mastering Word Stress & Connected Speech',
      'https://www.youtube.com/watch?v=d0yGdNEWdn0',
      'Short visual guide to English sentence rhythm and linking sounds before our Speaking Workshop.',
      'Speaking',
      {
        folder: 'Pronunciation & Fluency',
        tags: ['word-stress', 'connected-speech', 'pre-class'],
        inLibrary: true,
        classId: 'cls_10_3',
        attachTo: 'pre_class',
        targetId: 'pre_1',
        createdAt: daysAgo(6),
      }
    ),
    buildLink(
      'lnk_2',
      'Cambridge Dictionary — Sustainable Living Collocations',
      'https://dictionary.cambridge.org/',
      'Look up pronunciation (UK/US audio) and example sentences for our Unit 4 vocabulary list.',
      'Vocabulary',
      {
        folder: 'Dictionaries & Reference',
        tags: ['collocations', 'environment', 'reference'],
        inLibrary: true,
        classId: 'cls_10_3',
        attachTo: 'pre_class',
        targetId: 'pre_1',
        createdAt: daysAgo(6),
      }
    ),
    buildLink(
      'lnk_3',
      'Wordwall — Linking Words & Opinion Connectors',
      'https://wordwall.net/resource/31284920',
      'Quick interactive matching warm-up for transition phrases (however, furthermore, consequently).',
      'Grammar',
      {
        folder: 'Writing & Coherence',
        tags: ['connectors', 'interactive', 'b2'],
        inLibrary: true,
        classId: 'cls_11_1',
        attachTo: 'pre_class',
        targetId: 'pre_2',
        createdAt: daysAgo(4),
      }
    ),
    buildLink(
      'lnk_4',
      'British Council — Writing an Opinion Essay',
      'https://learnenglish.britishcouncil.org/skills/writing',
      'Review paragraph structure and formal register examples before drafting your essay.',
      'Writing',
      {
        folder: 'Writing & Coherence',
        tags: ['essay', 'structure', 'academic'],
        inLibrary: true,
        classId: 'cls_11_1',
        attachTo: 'post_class',
        targetId: 'post_2',
        createdAt: daysAgo(3),
      }
    ),
    buildLink(
      'lnk_5',
      'TED-Ed — Why Should You Read Sci-Fi?',
      'https://www.youtube.com/watch?v=2_G8V1qG2jQ',
      'Listening & critical reflection talk for English Club storytelling discussion.',
      'Listening',
      {
        folder: 'English Club Media',
        tags: ['listening', 'ted-ed', 'discussion'],
        inLibrary: true,
        classId: 'cls_club',
        attachTo: 'library',
        createdAt: daysAgo(10),
      }
    ),
    buildLink(
      'lnk_6',
      'Quizizz — Present Perfect vs. Past Simple Review',
      'https://quizizz.com/',
      'Self-paced grammar fluency check for Class 10/3 revision.',
      'Grammar',
      {
        folder: 'Grammar Practice',
        tags: ['tenses', 'quizizz', 'review'],
        inLibrary: true,
        attachTo: 'library',
        createdAt: daysAgo(12),
      }
    ),
  ];

  const preClassLessons: PreClassLesson[] = [
    {
      id: 'pre_1',
      classId: 'cls_10_3',
      title: 'Unit 4 Preparation: Green Cities & Daily Habits',
      description:
        'Watch the introductory pronunciation clip, review key environmental collocations, and complete the 5-item warm-up before Friday’s speaking circle.',
      objectives: [
        'Recognize stress patterns in 3-syllable sustainability words (e.g., renewable, recycle, sustainable).',
        'Use at least 5 target collocations accurately in context.',
        'Formulate one personal example ready to share during in-class pair work.',
      ],
      deadline: daysFromNow(3),
      status: 'published',
      coverImage: '/src/assets/images/lesson_speaking_cover_1795750050949.jpg',
      materials: [],
      externalLinkIds: ['lnk_1', 'lnk_2'],
      exercises: [
        {
          id: 'ex_1_1',
          format: 'mcq',
          prompt: 'Which collocation best completes the sentence: "Switching to solar panels helps households ___ their carbon footprint."',
          options: ['reduce', 'decline', 'shorten', 'drop down'],
          correctAnswer: 'reduce',
          explanation: 'We naturally say "reduce your carbon footprint" in English.',
          points: 2,
        },
        {
          id: 'ex_1_2',
          format: 'true_false',
          prompt: 'True or False: In the word "sustainable", the primary stress falls on the SECOND syllable (sus-TAIN-a-ble).',
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: 'Correct — sus-TAIN-a-ble stresses the second syllable.',
          points: 2,
        },
        {
          id: 'ex_1_3',
          format: 'fill_blank',
          prompt: 'Complete with one word: "Public transport becomes more attractive when cities invest ___ clean electric buses."',
          correctAnswer: 'in',
          explanation: 'The verb "invest" pairs with the preposition "in" (invest in + noun).',
          points: 2,
        },
        {
          id: 'ex_1_4',
          format: 'sentence_order',
          prompt: 'Arrange the phrase tokens into a natural sentence (type the full sentence): "plastic bags / reusable totes / instead of / bring / We should"',
          contextNote: 'Start with "We should..."',
          correctAnswer: 'We should bring reusable totes instead of plastic bags',
          explanation: 'Subject + modal + base verb + object + prepositional phrase.',
          points: 2,
        },
        {
          id: 'ex_1_5',
          format: 'short_answer',
          prompt: 'Write one eco-friendly habit you practice at school or home using "instead of" or "so that".',
          explanation: 'Ms. Hung will review your personal example before Friday’s class.',
          points: 2,
        },
      ],
      createdAt: daysAgo(6),
      updatedAt: daysAgo(5),
    },
    {
      id: 'pre_2',
      classId: 'cls_11_1',
      title: 'Module 3 Pre-Class: Structuring Cohesive Opinion Essays',
      description:
        'Explore academic transition signals and thesis framing before our live peer-editing workshop.',
      objectives: [
        'Distinguish between contrast connectors (however, although, despite) and addition connectors.',
        'Identify weak vs. arguable thesis statements.',
      ],
      deadline: daysFromNow(4),
      status: 'published',
      coverImage: '/src/assets/images/lesson_writing_cover_1795750052183.jpg',
      materials: [],
      externalLinkIds: ['lnk_3'],
      exercises: [
        {
          id: 'ex_2_1',
          format: 'mcq',
          prompt: 'Which connector requires a comma immediately after it at the start of a sentence?',
          options: ['Although', 'Despite', 'However', 'Whereas'],
          correctAnswer: 'However',
          explanation: '"However," is a conjunctive adverb and takes a comma when opening a sentence.',
          points: 3,
        },
        {
          id: 'ex_2_2',
          format: 'matching',
          prompt: 'Match each function to its formal connector (type e.g. "1-A, 2-B, 3-C"): 1. Contrast | 2. Result | 3. Addition — A. Furthermore | B. Consequently | C. Nevertheless',
          pairs: [
            { left: '1. Contrast', right: 'C. Nevertheless' },
            { left: '2. Result', right: 'B. Consequently' },
            { left: '3. Addition', right: 'A. Furthermore' },
          ],
          correctAnswer: '1-C, 2-B, 3-A',
          explanation: 'Nevertheless signals contrast, Consequently signals result, Furthermore adds a point.',
          points: 3,
        },
      ],
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
  ];

  const preClassProgress: PreClassProgress[] = [
    {
      id: 'pcp_1',
      lessonId: 'pre_1',
      studentUserId: 'usr_stu_1',
      completedMaterialIds: [],
      completedLinkIds: ['lnk_1', 'lnk_2'],
      exerciseAnswers: {
        ex_1_1: 'reduce',
        ex_1_2: 'True',
        ex_1_3: 'in',
        ex_1_4: 'We should bring reusable totes instead of plastic bags',
        ex_1_5: 'I bring a metal water bottle to school instead of buying plastic bottles.',
      },
      autoScore: 8,
      maxScore: 8,
      completed: true,
      submittedAt: daysAgo(2),
    },
    {
      id: 'pcp_2',
      lessonId: 'pre_1',
      studentUserId: 'usr_stu_2',
      completedMaterialIds: [],
      completedLinkIds: ['lnk_1'],
      exerciseAnswers: {
        ex_1_1: 'reduce',
        ex_1_2: 'False',
        ex_1_3: 'on',
      },
      autoScore: 2,
      maxScore: 8,
      completed: false,
    },
  ];

  const rubricTemplates = createDefaultRubrics();

  const postClassAssignments: PostClassAssignment[] = [
    {
      id: 'post_1',
      classId: 'cls_10_3',
      targetStudentIds: 'all',
      title: 'Speaking Task: A 90-Second Pitch for a Greener School',
      category: 'speaking',
      instructions:
        'Record a 60–90 second audio or video talk proposing ONE realistic green change for our school. Include: (1) the current issue, (2) your practical solution, and (3) how students can help.',
      deadline: daysFromNow(5),
      requirements: 'Audio or video recording (60–90s) + optional brief outline/transcript.',
      allowResubmit: true,
      aiEnabled: true,
      rubricTemplateId: 'rubric_tpl_speaking',
      rubric: [
        { id: 'rub_1', criterion: 'Pronunciation & Intonation', maxPoints: 25, description: 'Word stress, final consonants, and natural sentence rhythm.' },
        { id: 'rub_2', criterion: 'Fluency & Coherence', maxPoints: 25, description: 'Smoothness of delivery, minimal hesitation, and logical linking.' },
        { id: 'rub_3', criterion: 'Grammar & Vocabulary Control', maxPoints: 25, description: 'Accurate verb tenses, collocations, and unit vocabulary usage.' },
        { id: 'rub_4', criterion: 'Task Completion', maxPoints: 25, description: 'Fully addresses all prompt parts within the target time.' },
      ],
      supplementaryMaterials: [],
      externalLinkIds: [],
      status: 'published',
      createdAt: daysAgo(4),
    },
    {
      id: 'post_2',
      classId: 'cls_11_1',
      targetStudentIds: 'all',
      title: 'Opinion Essay: Should Smartphones Be Allowed in High School Classrooms?',
      category: 'writing',
      instructions:
        'Write a well-structured 220–280 word opinion essay presenting a clear thesis, two supported body paragraphs (using formal connectors), and a concise conclusion.',
      deadline: daysFromNow(6),
      requirements: '220–280 words written in the online editor or uploaded as PDF/DOCX.',
      allowResubmit: true,
      aiEnabled: true,
      rubricTemplateId: 'rubric_tpl_writing',
      rubric: [
        { id: 'rub_5', criterion: 'Task Achievement & Ideas', maxPoints: 30, description: 'Clear position, relevant supporting examples, and target word count.' },
        { id: 'rub_6', criterion: 'Coherence & Cohesion', maxPoints: 25, description: 'Logical paragraph progression and natural transition signals.' },
        { id: 'rub_7', criterion: 'Grammatical Range & Accuracy', maxPoints: 25, description: 'Control of complex sentences, tense consistency, and punctuation.' },
        { id: 'rub_8', criterion: 'Lexical Resource', maxPoints: 20, description: 'Precision, collocations, and appropriate register.' },
      ],
      supplementaryMaterials: [],
      externalLinkIds: ['lnk_4'],
      status: 'published',
      createdAt: daysAgo(3),
    },
    {
      id: 'post_3',
      classId: 'cls_10_3',
      targetStudentIds: 'all',
      title: 'Writing Paragraph: My Favorite Local Tradition',
      category: 'writing',
      instructions:
        'Write a vivid 120–160 word descriptive paragraph explaining one cultural tradition your family celebrates and why it matters to you.',
      deadline: daysFromNow(2),
      requirements: '120–160 words in the online writing studio.',
      allowResubmit: true,
      aiEnabled: true,
      rubricTemplateId: 'rubric_tpl_writing',
      rubric: [
        { id: 'rub_9', criterion: 'Content & Detail', maxPoints: 40, description: 'Engaging sensory details and clear topic sentence.' },
        { id: 'rub_10', criterion: 'Grammar & Vocabulary', maxPoints: 60, description: 'Correct present simple/past forms and descriptive adjectives.' },
      ],
      supplementaryMaterials: [],
      externalLinkIds: [],
      status: 'published',
      createdAt: daysAgo(7),
    },
  ];

  const sampleParagraph =
    'Every spring, my family prepares for Tet by cleaning our home together and visiting our grandparents’ house in the countryside. On New Year’s Eve, my mother teaches me how to wrap banh chung carefully with green dong leaves and bamboo strings. Although wrapping the rice cakes takes many hours, we always laugh and share stories about the past year while waiting by the warm pot. This tradition matters deeply to me because it slows down our busy lives and reminds us to appreciate family connection before the new school term begins.';

  const sampleEssayPending =
    'In recent years, the question of whether students should bring smartphones into high school classrooms have sparked lively debate. While phones can sometimes distract teenagers from listening, I believe they should be permitted under clear teacher guidelines because they support quick research and inclusive learning.\n\nFirst, smartphones give students immediate access to reliable dictionaries and interactive quizzes. During English lessons, for instance, checking pronunciation or joining a vocabulary poll takes less than thirty seconds, which keeps the lesson dynamic. However, unrestricted scrolling during lectures clearly harms concentration.\n\nTherefore, schools should not ban smartphones completely. Instead, teachers can set simple "screen-down" rules during explanations and invite students to use their devices purposefully during collaborative tasks.';

  const submissions: Submission[] = [
    {
      id: 'sub_1',
      assignmentId: 'post_3',
      studentUserId: 'usr_stu_1',
      classId: 'cls_10_3',
      status: 'reviewed',
      textContent: sampleParagraph,
      wordCount: 92,
      mediaFiles: [],
      submittedAt: daysAgo(2),
      updatedAt: daysAgo(1),
      versions: [
        {
          versionNumber: 1,
          textContent: sampleParagraph,
          wordCount: 92,
          mediaFiles: [],
          savedAt: daysAgo(2),
        },
      ],
      teacherScore: 88,
      maxScore: 100,
      teacherComments:
        'Warm, vivid storytelling, Minh Anh! Your sensory details ("green dong leaves and bamboo strings", "warm pot") really bring the scene to life. Next time, aim for 125–150 words by adding one sentence about what you wish for in the new year.',
      aiFeedbackReleased: {
        mode: 'writing',
        overallComments:
          'This is a heartfelt, well-organized paragraph with strong narrative flow and natural transition words ("Although", "because"). Expanding the ending slightly will help you meet the 120-word target comfortably.',
        estimatedCefr: 'B1+',
        suggestedScores: {
          taskAchievement: 8,
          coherence: 9,
          grammarAccuracy: 9,
          vocabularyRange: 8,
          sentenceStructure: 9,
          spellingPunctuation: 9,
          overallSuggested: 87,
        },
        strengths: [
          'Clear topic sentence introducing the cultural tradition immediately.',
          'Natural use of complex clauses with "Although" and "while waiting".',
          'Warm, authentic personal voice with specific cultural details.',
        ],
        errors: [
          {
            category: 'Word Count / Length',
            originalSentence: 'Total length is 92 words (target: 120–160 words).',
            correctedSentence: 'Add 2–3 sentences describing the atmosphere on the first morning of Tet.',
            explanation: 'Meeting the target length lets you develop your concluding reflection more fully.',
          },
        ],
        vocabularySuggestions: [
          {
            originalWord: 'very warm / nice',
            betterAlternatives: ['heartwarming', 'cherished', 'meaningful'],
            reason: 'Precise adjectives elevate descriptive paragraphs without sounding overly formal.',
          },
        ],
        improvedExamples: [
          {
            original: 'This tradition matters deeply to me because it slows down our busy lives.',
            improved: 'This cherished tradition matters deeply to me because it gently slows down our busy routines.',
            note: 'Adding "cherished" and "routines" sharpens the emotional tone while keeping your exact idea.',
          },
        ],
        recommendations: [
          'Add one concrete detail about the sights or sounds on New Year morning to reach 130+ words.',
          'Keep practicing complex sentences with "Although" and "while" — your comma placement is spot-on.',
        ],
        rubricTitle: 'Academic & Opinion Writing Rubric',
        rubricBreakdown: [
          {
            criterionName: 'Task Achievement & Ideas',
            weightPercent: 30,
            achievedLevel: 'Proficient',
            scoreOutOf100: 82,
            weightedPoints: 24.6,
            evidenceAndJustification: 'Strong cultural focus and sensory details, though 92 words is slightly below the 120–160 word target.',
            nextStep: 'Add 2 sentences describing New Year morning.',
          },
          {
            criterionName: 'Coherence & Cohesion',
            weightPercent: 25,
            achievedLevel: 'Exemplary',
            scoreOutOf100: 92,
            weightedPoints: 23,
            evidenceAndJustification: 'Smooth chronological flow using "Although", "while", and "because".',
            nextStep: 'Maintain this natural connector control in longer essays.',
          },
          {
            criterionName: 'Grammatical Range & Accuracy',
            weightPercent: 25,
            achievedLevel: 'Exemplary',
            scoreOutOf100: 90,
            weightedPoints: 22.5,
            evidenceAndJustification: 'Accurate present simple habits and complex subordinate clauses.',
            nextStep: 'Experiment with a participle clause for variety.',
          },
          {
            criterionName: 'Lexical Resource',
            weightPercent: 20,
            achievedLevel: 'Proficient',
            scoreOutOf100: 85,
            weightedPoints: 17,
            evidenceAndJustification: 'Effective specific nouns ("dong leaves", "bamboo strings").',
            nextStep: 'Swap general adjectives for "cherished" or "heartwarming".',
          },
        ],
        generatedAt: daysAgo(1),
      },
      aiReleasedToStudent: true,
      reviewedAt: daysAgo(1),
    },
    {
      id: 'sub_2',
      assignmentId: 'post_2',
      studentUserId: 'usr_stu_4',
      classId: 'cls_11_1',
      status: 'submitted',
      textContent: sampleEssayPending,
      wordCount: 126,
      mediaFiles: [],
      submittedAt: daysAgo(1),
      updatedAt: daysAgo(1),
      versions: [
        {
          versionNumber: 1,
          textContent: sampleEssayPending,
          wordCount: 126,
          mediaFiles: [],
          savedAt: daysAgo(1),
        },
      ],
      maxScore: 100,
      aiReleasedToStudent: false,
    },
    {
      id: 'sub_3',
      assignmentId: 'post_1',
      studentUserId: 'usr_stu_1',
      classId: 'cls_10_3',
      status: 'submitted',
      transcript:
        'Hello Ms. Hung and classmates. Today I would like to pitch a simple idea for a greener school: adding clearly labeled water refill stations near the sports yard. Right now, many students buy single-use plastic bottles after PE class because the old fountain is far away. If we install two filtered refill taps and encourage everyone to bring reusable bottles, we can cut plastic waste every week. Students can also join a Green Monitor team to remind each class. Thank you for listening.',
      mediaFiles: [],
      submittedAt: daysAgo(1),
      updatedAt: daysAgo(1),
      versions: [
        {
          versionNumber: 1,
          transcript:
            'Hello Ms. Hung and classmates. Today I would like to pitch a simple idea for a greener school...',
          mediaFiles: [],
          savedAt: daysAgo(1),
        },
      ],
      maxScore: 100,
      aiReleasedToStudent: false,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'not_1',
      userId: teacher.id,
      title: 'New Essay Submission from Le Thao Vy',
      message: 'Le Thao Vy (Class 11/1) submitted "Opinion Essay: Should Smartphones Be Allowed in High School Classrooms?".',
      type: 'submission',
      relatedView: 'submissions',
      read: false,
      createdAt: daysAgo(1),
    },
    {
      id: 'not_2',
      userId: teacher.id,
      title: 'New Speaking Submission from Nguyen Minh Anh',
      message: 'Nguyen Minh Anh (Class 10/3) submitted "A 90-Second Pitch for a Greener School". Ready for AI & teacher review.',
      type: 'submission',
      relatedView: 'ai-feedback',
      read: false,
      createdAt: daysAgo(1),
    },
    {
      id: 'not_3',
      userId: 'usr_stu_1',
      title: 'Feedback Released: My Favorite Local Tradition',
      message: 'Ms. Hung reviewed your paragraph and released AI writing suggestions (Score: 88/100).',
      type: 'feedback',
      relatedView: 'ai-feedback',
      read: false,
      createdAt: daysAgo(1),
    },
    {
      id: 'not_4',
      userId: 'usr_stu_1',
      title: 'Pre-Class Preparation Published',
      message: 'Unit 4 Preparation: Green Cities & Daily Habits is open for Class 10/3.',
      type: 'pre_class',
      relatedView: 'pre-class',
      read: true,
      createdAt: daysAgo(5),
    },
  ];

  const activityFeed: ActivityEvent[] = [
    {
      id: 'act_1',
      eventType: 'ai_feedback_released',
      classId: 'cls_10_3',
      className: 'Class 10/3',
      studentUserId: 'usr_stu_1',
      studentName: 'Nguyen Minh Anh',
      assignmentType: 'writing',
      targetId: 'sub_1',
      targetTitle: 'Writing Paragraph: My Favorite Local Tradition',
      summary: 'AI & teacher feedback released to Nguyen Minh Anh',
      scoreDisplay: '88/100',
      createdAt: daysAgo(1),
    },
    {
      id: 'act_2',
      eventType: 'post_class_submitted',
      classId: 'cls_11_1',
      className: 'Class 11/1',
      studentUserId: 'usr_stu_4',
      studentName: 'Le Thao Vy',
      assignmentType: 'writing',
      targetId: 'sub_2',
      targetTitle: 'Opinion Essay: Should Smartphones Be Allowed in High School Classrooms?',
      summary: 'Le Thao Vy submitted a 126-word writing essay',
      createdAt: daysAgo(1),
    },
    {
      id: 'act_3',
      eventType: 'post_class_submitted',
      classId: 'cls_10_3',
      className: 'Class 10/3',
      studentUserId: 'usr_stu_1',
      studentName: 'Nguyen Minh Anh',
      assignmentType: 'speaking',
      targetId: 'sub_3',
      targetTitle: 'Speaking Task: A 90-Second Pitch for a Greener School',
      summary: 'Nguyen Minh Anh submitted a speaking pitch',
      createdAt: daysAgo(1),
    },
    {
      id: 'act_4',
      eventType: 'pre_class_completed',
      classId: 'cls_10_3',
      className: 'Class 10/3',
      studentUserId: 'usr_stu_1',
      studentName: 'Nguyen Minh Anh',
      assignmentType: 'pre_class',
      targetId: 'pre_1',
      targetTitle: 'Unit 4 Preparation: Green Cities & Daily Habits',
      summary: 'Nguyen Minh Anh completed all pre-class preparation exercises',
      scoreDisplay: '8/8',
      createdAt: daysAgo(2),
    },
  ];

  return {
    users: [teacher, ...students],
    classes,
    enrollments,
    preClassLessons,
    preClassProgress,
    postClassAssignments,
    submissions,
    externalLinks,
    notifications,
    activityFeed,
    rubricTemplates,
    siteDesign: createDefaultSiteDesign(),
  };
}

let cachedDb: ClassroomDB | null = null;

export function readDB(): ClassroomDB {
  ensureDirectories();
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    writeDB(seed);
    cachedDb = seed;
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Partial<ClassroomDB>;
  // Backfill newly introduced collections cleanly on existing databases
  let mutated = false;
  if (!Array.isArray(parsed.activityFeed)) {
    parsed.activityFeed = [];
    mutated = true;
  }
  if (!Array.isArray(parsed.rubricTemplates)) {
    parsed.rubricTemplates = createDefaultRubrics();
    mutated = true;
  }
  if (!parsed.siteDesign) {
    parsed.siteDesign = createDefaultSiteDesign();
    mutated = true;
  }
  cachedDb = parsed as ClassroomDB;
  if (mutated) {
    writeDB(cachedDb);
  }
  return cachedDb;
}

export function writeDB(db: ClassroomDB): void {
  ensureDirectories();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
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
