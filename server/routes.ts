import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Router, Response } from 'express';
import multer from 'multer';
import {
  AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireTeacher,
  signAuthToken,
  verifyPassword,
} from './auth.ts';
import {
  UPLOADS_DIR,
  addNotification,
  createDefaultSiteDesign,
  ensureDirectories,
  readDB,
  recordActivityEvent,
  sanitizeUser,
  uid,
  writeDB,
} from './store.ts';
import { parseAndValidateExternalUrl } from './linkParser.ts';
import { runSubmissionAIAnalysis } from './ai.ts';
import { broadcastActivityEvent, registerActivityStreamClient } from './realtime.ts';
import {
  AIFeedbackPayload,
  AIRubricCriterion,
  ExerciseItem,
  MaterialItem,
  PreClassProgress,
  Submission,
} from '../src/types.ts';

ensureDirectories();

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.webm',
  '.mp4',
  '.mov',
  '.zip',
  '.txt',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDirectories();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error(`Unsupported file format: ${ext || 'unknown'}`));
      return;
    }
    cb(null, true);
  },
});

function inferMaterialType(ext: string, mime: string): MaterialItem['type'] {
  if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext) || mime.startsWith('image/')) return 'image';
  if (['.mp3', '.wav', '.m4a', '.ogg'].includes(ext) || mime.startsWith('audio/')) return 'audio';
  if (['.mp4', '.mov', '.webm'].includes(ext)) {
    if (mime.startsWith('audio/')) return 'audio';
    return 'video';
  }
  if (['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt'].includes(ext)) return 'document';
  if (ext === '.zip') return 'zip';
  return 'other';
}

function autoGradeExercises(exercises: ExerciseItem[], answers: Record<string, string>): { autoScore: number; maxScore: number } {
  let autoScore = 0;
  let maxScore = 0;
  for (const ex of exercises) {
    if (!ex.correctAnswer) continue;
    maxScore += ex.points;
    const given = (answers[ex.id] || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const expected = ex.correctAnswer.trim().toLowerCase().replace(/\s+/g, ' ');
    if (given && given === expected) {
      autoScore += ex.points;
    }
  }
  return { autoScore, maxScore };
}

function isLinkAvailableNow(availableFrom?: string, availableUntil?: string): boolean {
  const now = Date.now();
  if (availableFrom && new Date(availableFrom).getTime() > now) return false;
  if (availableUntil && new Date(availableUntil).getTime() < now) return false;
  return true;
}

function sanitizeImagePath(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/api/files/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function createApiRouter(): Router {
  const router = Router();

  // ---------------- PUBLIC SITE DESIGN ----------------

  router.get('/design', (_req, res: Response) => {
    const db = readDB();
    res.json({ siteDesign: db.siteDesign });
  });

  router.put('/design', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    if (req.body?.reset) {
      db.siteDesign = createDefaultSiteDesign();
      writeDB(db);
      return res.json({ siteDesign: db.siteDesign });
    }
    const b = req.body || {};
    const current = db.siteDesign;
    db.siteDesign = {
      siteTitle: b.siteTitle !== undefined ? String(b.siteTitle).trim() || current.siteTitle : current.siteTitle,
      siteTagline: b.siteTagline !== undefined ? String(b.siteTagline).trim() : current.siteTagline,
      heroKicker: b.heroKicker !== undefined ? String(b.heroKicker).trim() : current.heroKicker,
      heroHeadline: b.heroHeadline !== undefined ? String(b.heroHeadline).trim() : current.heroHeadline,
      heroSubheading: b.heroSubheading !== undefined ? String(b.heroSubheading).trim() : current.heroSubheading,
      preClassSubheading: b.preClassSubheading !== undefined ? String(b.preClassSubheading).trim() : current.preClassSubheading,
      postClassSubheading: b.postClassSubheading !== undefined ? String(b.postClassSubheading).trim() : current.postClassSubheading,
      heroImageUrl: sanitizeImagePath(b.heroImageUrl, current.heroImageUrl),
      teacherAvatarUrl: sanitizeImagePath(b.teacherAvatarUrl, current.teacherAvatarUrl),
      wallpaperType: ['solid', 'pattern', 'image'].includes(b.wallpaperType) ? b.wallpaperType : current.wallpaperType,
      wallpaperColor: /^#[0-9A-Fa-f]{6}$/.test(String(b.wallpaperColor || '')) ? b.wallpaperColor : current.wallpaperColor,
      wallpaperImageUrl: b.wallpaperImageUrl ? sanitizeImagePath(b.wallpaperImageUrl, '') : '',
      wallpaperOpacity:
        typeof b.wallpaperOpacity === 'number'
          ? Math.min(0.4, Math.max(0.04, b.wallpaperOpacity))
          : current.wallpaperOpacity,
      accentTheme: ['navy', 'ocean', 'emerald', 'indigo'].includes(b.accentTheme)
        ? b.accentTheme
        : current.accentTheme,
      updatedAt: new Date().toISOString(),
    };
    writeDB(db);
    res.json({ siteDesign: db.siteDesign });
  });

  // ---------------- REAL-TIME ACTIVITY STREAM (SSE) ----------------

  router.get('/activity/stream', requireAuth, requireTeacher, (_req: AuthenticatedRequest, res: Response) => {
    registerActivityStreamClient(res);
  });

  // ---------------- AUTH & FIRST-RUN SETUP ----------------

  router.get('/auth/status', (_req, res: Response) => {
    const db = readDB();
    const teacher = db.users.find((u) => u.role === 'teacher');
    const envPasscodeSet = Boolean(process.env.TEACHER_ADMIN_PASSCODE?.trim());
    const teacherClaimed = envPasscodeSet || Boolean(teacher?.passwordHash);
    const unactivatedStudents = db.users
      .filter((u) => u.role === 'student' && u.needsActivation)
      .map((u) => ({
        id: u.id,
        name: u.name,
        studentId: u.studentId || '',
        username: u.username,
        email: u.email,
      }));
    res.json({
      teacherClaimed,
      usesEnvPasscode: envPasscodeSet,
      teacherEmail: teacher?.email || 'ms.hung@englishclass.edu',
      unactivatedStudents,
    });
  });

  router.post('/auth/claim-teacher', (req, res: Response) => {
    const db = readDB();
    const envPasscode = process.env.TEACHER_ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      return res.status(400).json({ error: 'Teacher passcode is managed via environment settings.' });
    }
    const teacher = db.users.find((u) => u.role === 'teacher');
    if (!teacher) return res.status(404).json({ error: 'Teacher account not found.' });
    if (teacher.passwordHash && !teacher.needsActivation) {
      return res.status(409).json({ error: 'Teacher password has already been claimed. Please sign in.' });
    }
    const password = String(req.body?.password || '');
    if (password.length < 6) {
      return res.status(400).json({ error: 'Please choose a password of at least 6 characters.' });
    }
    teacher.passwordHash = hashPassword(password);
    teacher.needsActivation = false;
    writeDB(db);
    const token = signAuthToken(teacher.id, teacher.role);
    res.json({ token, user: sanitizeUser(teacher) });
  });

  router.post('/auth/login', (req, res: Response) => {
    const db = readDB();
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const roleHint = req.body?.role as 'teacher' | 'student' | undefined;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter your email/username and password.' });
    }

    const user = db.users.find((u) => {
      if (roleHint && u.role !== roleHint) return false;
      return (
        u.email.toLowerCase() === identifier ||
        u.username.toLowerCase() === identifier ||
        (u.studentId && u.studentId.toLowerCase() === identifier)
      );
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your details.' });
    }

    if (user.role === 'teacher') {
      const envPasscode = process.env.TEACHER_ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        if (password !== envPasscode) {
          return res.status(401).json({ error: 'Incorrect teacher passcode.' });
        }
        const token = signAuthToken(user.id, user.role);
        return res.json({ token, user: sanitizeUser(user) });
      }
    }

    if (!user.passwordHash || user.needsActivation) {
      return res.status(403).json({
        error: 'This account has not been activated yet. Please set your password first.',
        needsActivation: true,
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }

    const token = signAuthToken(user.id, user.role);
    res.json({ token, user: sanitizeUser(user) });
  });

  router.post('/auth/activate-student', (req, res: Response) => {
    const db = readDB();
    const studentId = String(req.body?.studentId || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!studentId || password.length < 6) {
      return res.status(400).json({
        error: 'Enter your Student ID and a password of at least 6 characters.',
      });
    }

    const student = db.users.find(
      (u) =>
        u.role === 'student' &&
        (u.studentId?.toLowerCase() === studentId || u.username.toLowerCase() === studentId)
    );
    if (!student) {
      return res.status(404).json({ error: 'Student profile not found.' });
    }
    if (!student.needsActivation && student.passwordHash) {
      return res.status(409).json({ error: 'This student account is already active. Please sign in.' });
    }

    student.passwordHash = hashPassword(password);
    student.needsActivation = false;
    writeDB(db);
    const token = signAuthToken(student.id, student.role);
    res.json({ token, user: sanitizeUser(student) });
  });

  router.post('/auth/register-student', (req, res: Response) => {
    const db = readDB();
    const name = String(req.body?.name || '').trim();
    const studentId = String(req.body?.studentId || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || email.split('@')[0] || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const classCode = String(req.body?.classCode || '').trim().toUpperCase();

    if (!name || !studentId || !email || password.length < 6) {
      return res.status(400).json({
        error: 'Full name, Student ID, email, and a password (6+ characters) are required.',
      });
    }

    const duplicate = db.users.find(
      (u) =>
        u.email.toLowerCase() === email ||
        u.username.toLowerCase() === username ||
        (u.studentId && u.studentId.toLowerCase() === studentId.toLowerCase())
    );
    if (duplicate) {
      return res.status(409).json({ error: 'A student with that email, username, or Student ID already exists.' });
    }

    const matchedClass = classCode
      ? db.classes.find((c) => c.classCode.toUpperCase() === classCode)
      : undefined;
    if (classCode && !matchedClass) {
      return res.status(404).json({ error: `No class found matching invitation code "${classCode}".` });
    }

    const newUserId = uid('usr_stu');
    const newStudent = {
      id: newUserId,
      role: 'student' as const,
      name,
      email,
      username,
      studentId,
      passwordHash: hashPassword(password),
      needsActivation: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newStudent);

    if (matchedClass) {
      db.enrollments.push({
        id: uid('enr'),
        classId: matchedClass.id,
        studentUserId: newUserId,
        status: 'pending',
        joinedAt: new Date().toISOString(),
      });
      const teacher = db.users.find((u) => u.role === 'teacher');
      if (teacher) {
        addNotification(
          db,
          teacher.id,
          `New Class Join Request: ${name}`,
          `${name} (${studentId}) registered with code ${matchedClass.classCode} to join ${matchedClass.name}.`,
          'class',
          'classes'
        );
      }
    }

    writeDB(db);
    const token = signAuthToken(newStudent.id, newStudent.role);
    res.status(201).json({ token, user: sanitizeUser(newStudent) });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: sanitizeUser(user) });
  });

  // ---------------- WORKSPACE SNAPSHOT ----------------

  router.get('/workspace', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const currentUser = db.users.find((u) => u.id === req.auth!.userId);
    if (!currentUser) return res.status(404).json({ error: 'User not found.' });

    if (currentUser.role === 'teacher') {
      return res.json({
        user: sanitizeUser(currentUser),
        classes: db.classes,
        enrollments: db.enrollments,
        students: db.users.filter((u) => u.role === 'student').map(sanitizeUser),
        preClassLessons: db.preClassLessons,
        preClassProgress: db.preClassProgress,
        postClassAssignments: db.postClassAssignments,
        submissions: db.submissions,
        externalLinks: db.externalLinks,
        notifications: db.notifications.filter((n) => n.userId === currentUser.id),
        activityFeed: db.activityFeed,
        rubricTemplates: db.rubricTemplates,
        siteDesign: db.siteDesign,
      });
    }

    // Student strict RBAC filtering
    const studentEnrollments = db.enrollments.filter((e) => e.studentUserId === currentUser.id);
    const approvedClassIds = new Set(
      studentEnrollments.filter((e) => e.status === 'approved').map((e) => e.classId)
    );

    const visibleLessons = db.preClassLessons.filter(
      (l) => l.status === 'published' && approvedClassIds.has(l.classId)
    );
    const visibleLessonIds = new Set(visibleLessons.map((l) => l.id));

    const visibleAssignments = db.postClassAssignments.filter(
      (a) =>
        a.status === 'published' &&
        approvedClassIds.has(a.classId) &&
        (a.targetStudentIds === 'all' || a.targetStudentIds.includes(currentUser.id))
    );
    const visibleAssignmentIds = new Set(visibleAssignments.map((a) => a.id));

    const studentSubmissions = db.submissions
      .filter((s) => s.studentUserId === currentUser.id && visibleAssignmentIds.has(s.assignmentId))
      .map((s) => ({
        ...s,
        aiFeedbackDraft: undefined,
        aiFeedbackReleased: s.aiReleasedToStudent ? s.aiFeedbackReleased : undefined,
      }));

    const visibleLinks = db.externalLinks.filter((lnk) => {
      if (!lnk.visibleToStudents) return false;
      if (!isLinkAvailableNow(lnk.availableFrom, lnk.availableUntil)) return false;
      if (lnk.attachTo === 'pre_class' && lnk.targetId) return visibleLessonIds.has(lnk.targetId);
      if (lnk.attachTo === 'post_class' && lnk.targetId) return visibleAssignmentIds.has(lnk.targetId);
      if (lnk.classId) return approvedClassIds.has(lnk.classId);
      return false;
    });

    res.json({
      user: sanitizeUser(currentUser),
      classes: db.classes.filter((c) => approvedClassIds.has(c.id)),
      enrollments: studentEnrollments,
      students: [sanitizeUser(currentUser)],
      preClassLessons: visibleLessons,
      preClassProgress: db.preClassProgress.filter((p) => p.studentUserId === currentUser.id),
      postClassAssignments: visibleAssignments,
      submissions: studentSubmissions,
      externalLinks: visibleLinks,
      notifications: db.notifications.filter((n) => n.userId === currentUser.id),
      activityFeed: [],
      rubricTemplates: [],
      siteDesign: db.siteDesign,
    });
  });

  // ---------------- FILE UPLOAD ----------------

  router.post('/upload', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'File upload failed.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }
      const ext = path.extname(req.file.originalname).toLowerCase();
      const item: MaterialItem = {
        id: uid('mat'),
        title: req.body?.title || req.file.originalname,
        type: inferMaterialType(ext, req.file.mimetype),
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        url: `/api/files/${encodeURIComponent(req.file.filename)}`,
        downloadable: req.body?.downloadable !== 'false',
      };
      res.status(201).json({ file: item });
    });
  });

  // ---------------- RUBRIC BUILDER CRUD ----------------

  router.post('/rubrics', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Rubric title is required.' });
    const criteria: AIRubricCriterion[] = Array.isArray(b.criteria) ? b.criteria : [];
    if (!criteria.length) return res.status(400).json({ error: 'Add at least one grading criterion.' });

    const nowIso = new Date().toISOString();
    const rubric = {
      id: uid('rubric_tpl'),
      title,
      category: b.category || 'all',
      description: String(b.description || '').trim(),
      criteria,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.rubricTemplates.unshift(rubric);
    writeDB(db);
    res.status(201).json({ rubric });
  });

  router.put('/rubrics/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const rubric = db.rubricTemplates.find((r) => r.id === req.params.id);
    if (!rubric) return res.status(404).json({ error: 'Rubric not found.' });
    const b = req.body || {};
    if (b.title !== undefined) rubric.title = String(b.title).trim();
    if (b.category !== undefined) rubric.category = b.category;
    if (b.description !== undefined) rubric.description = String(b.description).trim();
    if (Array.isArray(b.criteria)) rubric.criteria = b.criteria;
    rubric.updatedAt = new Date().toISOString();
    writeDB(db);
    res.json({ rubric });
  });

  router.delete('/rubrics/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    db.rubricTemplates = db.rubricTemplates.filter((r) => r.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  // ---------------- CLASSES & STUDENTS ----------------

  router.post('/classes', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const academicYear = String(req.body?.academicYear || '2026–2027').trim();
    const level = String(req.body?.level || 'Intermediate').trim();
    const customCode = String(req.body?.classCode || '').trim().toUpperCase();
    if (!name) return res.status(400).json({ error: 'Class name is required.' });

    const classCode =
      customCode ||
      `HUNG${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    if (db.classes.some((c) => c.classCode.toUpperCase() === classCode)) {
      return res.status(409).json({ error: `Class code ${classCode} is already in use.` });
    }

    const cls = {
      id: uid('cls'),
      name,
      description,
      academicYear,
      level,
      classCode,
      teacherId: req.auth!.userId,
      createdAt: new Date().toISOString(),
    };
    db.classes.push(cls);
    writeDB(db);
    res.status(201).json({ classGroup: cls });
  });

  router.put('/classes/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const cls = db.classes.find((c) => c.id === req.params.id);
    if (!cls) return res.status(404).json({ error: 'Class not found.' });
    if (req.body?.name) cls.name = String(req.body.name).trim();
    if (req.body?.description !== undefined) cls.description = String(req.body.description).trim();
    if (req.body?.academicYear) cls.academicYear = String(req.body.academicYear).trim();
    if (req.body?.level) cls.level = String(req.body.level).trim();
    if (req.body?.regenerateCode) {
      cls.classCode = `HUNG${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    }
    writeDB(db);
    res.json({ classGroup: cls });
  });

  router.delete('/classes/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    db.classes = db.classes.filter((c) => c.id !== req.params.id);
    db.enrollments = db.enrollments.filter((e) => e.classId !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  router.post('/classes/join', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.role !== 'student') {
      return res.status(403).json({ error: 'Only students can join classes via invitation code.' });
    }
    const db = readDB();
    const classCode = String(req.body?.classCode || '').trim().toUpperCase();
    const cls = db.classes.find((c) => c.classCode.toUpperCase() === classCode);
    if (!cls) {
      return res.status(404).json({ error: `No class found with code "${classCode}".` });
    }
    const existing = db.enrollments.find(
      (e) => e.classId === cls.id && e.studentUserId === req.auth!.userId
    );
    if (existing) {
      return res.status(409).json({
        error:
          existing.status === 'approved'
            ? `You are already enrolled in ${cls.name}.`
            : `Your request to join ${cls.name} is awaiting Ms. Hung's approval.`,
      });
    }
    const student = db.users.find((u) => u.id === req.auth!.userId);
    const enrollment = {
      id: uid('enr'),
      classId: cls.id,
      studentUserId: req.auth!.userId,
      status: 'pending' as const,
      joinedAt: new Date().toISOString(),
    };
    db.enrollments.push(enrollment);
    const teacher = db.users.find((u) => u.role === 'teacher');
    if (teacher && student) {
      addNotification(
        db,
        teacher.id,
        `Class Join Request: ${student.name}`,
        `${student.name} requested to join ${cls.name} using code ${cls.classCode}.`,
        'class',
        'classes'
      );
    }
    writeDB(db);
    res.status(201).json({ enrollment, className: cls.name });
  });

  router.post('/enrollments/:id/decision', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const enrollment = db.enrollments.find((e) => e.id === req.params.id);
    if (!enrollment) return res.status(404).json({ error: 'Enrollment request not found.' });
    const decision = req.body?.decision as 'approve' | 'reject';
    const cls = db.classes.find((c) => c.id === enrollment.classId);

    if (decision === 'approve') {
      enrollment.status = 'approved';
      if (cls) {
        addNotification(
          db,
          enrollment.studentUserId,
          `Enrollment Approved: ${cls.name}`,
          `Ms. Hung approved your request to join ${cls.name}. You can now access lessons and assignments.`,
          'class',
          'classes'
        );
      }
    } else {
      db.enrollments = db.enrollments.filter((e) => e.id !== enrollment.id);
    }
    writeDB(db);
    res.json({ ok: true });
  });

  router.post('/students', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const name = String(req.body?.name || '').trim();
    const studentId = String(req.body?.studentId || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const username = String(req.body?.username || email.split('@')[0] || studentId).trim().toLowerCase();
    const password = String(req.body?.password || '');
    const classId = String(req.body?.classId || '');

    if (!name || !studentId || !email) {
      return res.status(400).json({ error: 'Name, Student ID, and Email are required.' });
    }
    if (
      db.users.some(
        (u) =>
          u.email.toLowerCase() === email ||
          (u.studentId && u.studentId.toLowerCase() === studentId.toLowerCase())
      )
    ) {
      return res.status(409).json({ error: 'A student with this email or Student ID already exists.' });
    }

    const newStu = {
      id: uid('usr_stu'),
      role: 'student' as const,
      name,
      email,
      username,
      studentId,
      passwordHash: password.length >= 6 ? hashPassword(password) : null,
      needsActivation: password.length < 6,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newStu);
    if (classId && db.classes.some((c) => c.id === classId)) {
      db.enrollments.push({
        id: uid('enr'),
        classId,
        studentUserId: newStu.id,
        status: 'approved',
        joinedAt: new Date().toISOString(),
      });
    }
    writeDB(db);
    res.status(201).json({ student: sanitizeUser(newStu) });
  });

  router.post('/students/import', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const classId = String(req.body?.classId || '');
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) {
      return res.status(400).json({ error: 'No student rows provided to import.' });
    }

    let addedCount = 0;
    let enrolledCount = 0;
    for (const row of rows) {
      const name = String(row.name || '').trim();
      const studentId = String(row.studentId || '').trim();
      const email = String(row.email || `${studentId.toLowerCase()}@student.edu`).trim().toLowerCase();
      const username = String(row.username || studentId || email.split('@')[0]).trim().toLowerCase();
      if (!name || !studentId) continue;

      let student = db.users.find(
        (u) =>
          u.role === 'student' &&
          ((u.studentId && u.studentId.toLowerCase() === studentId.toLowerCase()) ||
            u.email.toLowerCase() === email)
      );
      if (!student) {
        student = {
          id: uid('usr_stu'),
          role: 'student',
          name,
          email,
          username,
          studentId,
          passwordHash: null,
          needsActivation: true,
          createdAt: new Date().toISOString(),
        };
        db.users.push(student);
        addedCount++;
      }
      if (
        classId &&
        db.classes.some((c) => c.id === classId) &&
        !db.enrollments.some((e) => e.classId === classId && e.studentUserId === student!.id)
      ) {
        db.enrollments.push({
          id: uid('enr'),
          classId,
          studentUserId: student.id,
          status: 'approved',
          joinedAt: new Date().toISOString(),
        });
        enrolledCount++;
      }
    }

    writeDB(db);
    res.json({ addedCount, enrolledCount });
  });

  router.put('/students/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const student = db.users.find((u) => u.id === req.params.id && u.role === 'student');
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    if (req.body?.name) student.name = String(req.body.name).trim();
    if (req.body?.email) student.email = String(req.body.email).trim().toLowerCase();
    if (req.body?.username) student.username = String(req.body.username).trim().toLowerCase();
    if (req.body?.studentId) student.studentId = String(req.body.studentId).trim();
    if (req.body?.newPassword && String(req.body.newPassword).length >= 6) {
      student.passwordHash = hashPassword(String(req.body.newPassword));
      student.needsActivation = false;
    }
    if (Array.isArray(req.body?.classIds)) {
      const targetIds = new Set<string>(req.body.classIds);
      db.enrollments = db.enrollments.filter((e) => e.studentUserId !== student.id);
      for (const cid of targetIds) {
        if (db.classes.some((c) => c.id === cid)) {
          db.enrollments.push({
            id: uid('enr'),
            classId: cid,
            studentUserId: student.id,
            status: 'approved',
            joinedAt: new Date().toISOString(),
          });
        }
      }
    }
    writeDB(db);
    res.json({ student: sanitizeUser(student) });
  });

  router.delete('/students/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    db.users = db.users.filter((u) => !(u.id === req.params.id && u.role === 'student'));
    db.enrollments = db.enrollments.filter((e) => e.studentUserId !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  // ---------------- PRE-CLASS LESSONS ----------------

  router.post('/pre-class', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const b = req.body;
    if (!b?.title || !b?.classId) {
      return res.status(400).json({ error: 'Lesson title and target class are required.' });
    }
    const lessonId = uid('pre');
    const nowIso = new Date().toISOString();
    const newLesson = {
      id: lessonId,
      classId: b.classId,
      title: String(b.title).trim(),
      description: String(b.description || '').trim(),
      objectives: Array.isArray(b.objectives) ? b.objectives.filter(Boolean) : [],
      deadline: b.deadline || new Date(Date.now() + 3 * 86400000).toISOString(),
      status: (b.status === 'published' ? 'published' : 'draft') as 'draft' | 'published',
      materials: Array.isArray(b.materials) ? b.materials : [],
      exercises: Array.isArray(b.exercises) ? b.exercises : [],
      externalLinkIds: Array.isArray(b.externalLinkIds) ? b.externalLinkIds : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (Array.isArray(b.newLinks)) {
      for (const rawLnk of b.newLinks) {
        const meta = parseAndValidateExternalUrl(rawLnk.url || '');
        if (!meta.valid) continue;
        const linkId = uid('lnk');
        db.externalLinks.unshift({
          id: linkId,
          title: rawLnk.title || meta.platformType,
          url: meta.normalizedUrl,
          description: rawLnk.description || '',
          platformType: meta.platformType,
          domain: meta.domain,
          thumbnailUrl: meta.thumbnailUrl,
          embedUrl: meta.embedUrl,
          canEmbed: meta.canEmbed,
          categorySkill: rawLnk.categorySkill || 'General',
          folder: rawLnk.folder || 'Lesson Attachments',
          tags: Array.isArray(rawLnk.tags) ? rawLnk.tags : [],
          inLibrary: Boolean(rawLnk.saveToLibrary ?? true),
          classId: b.classId,
          attachTo: 'pre_class',
          targetId: lessonId,
          visibleToStudents: rawLnk.visibleToStudents ?? true,
          createdAt: nowIso,
        });
        newLesson.externalLinkIds.push(linkId);
      }
    }

    db.preClassLessons.unshift(newLesson);

    if (newLesson.status === 'published') {
      const enrolled = db.enrollments.filter((e) => e.classId === newLesson.classId && e.status === 'approved');
      for (const e of enrolled) {
        addNotification(
          db,
          e.studentUserId,
          `New Pre-Class Lesson: ${newLesson.title}`,
          `Ms. Hung published pre-class preparation materials. Complete before ${new Date(newLesson.deadline).toLocaleDateString()}.`,
          'pre_class',
          'pre-class'
        );
      }
    }

    writeDB(db);
    res.status(201).json({ lesson: newLesson });
  });

  router.put('/pre-class/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const lesson = db.preClassLessons.find((l) => l.id === req.params.id);
    if (!lesson) return res.status(404).json({ error: 'Pre-class lesson not found.' });
    const prevStatus = lesson.status;
    const b = req.body;
    if (b.title !== undefined) lesson.title = String(b.title).trim();
    if (b.description !== undefined) lesson.description = String(b.description).trim();
    if (b.classId !== undefined) lesson.classId = b.classId;
    if (Array.isArray(b.objectives)) lesson.objectives = b.objectives.filter(Boolean);
    if (b.deadline !== undefined) lesson.deadline = b.deadline;
    if (b.status === 'published' || b.status === 'draft') lesson.status = b.status;
    if (Array.isArray(b.materials)) lesson.materials = b.materials;
    if (Array.isArray(b.exercises)) lesson.exercises = b.exercises;
    if (Array.isArray(b.externalLinkIds)) lesson.externalLinkIds = b.externalLinkIds;
    lesson.updatedAt = new Date().toISOString();

    if (prevStatus !== 'published' && lesson.status === 'published') {
      const enrolled = db.enrollments.filter((e) => e.classId === lesson.classId && e.status === 'approved');
      for (const e of enrolled) {
        addNotification(
          db,
          e.studentUserId,
          `Pre-Class Lesson Published: ${lesson.title}`,
          `New pre-class preparation is now available for your class.`,
          'pre_class',
          'pre-class'
        );
      }
    }
    writeDB(db);
    res.json({ lesson });
  });

  router.delete('/pre-class/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    db.preClassLessons = db.preClassLessons.filter((l) => l.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  router.post('/pre-class/:id/progress', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const lesson = db.preClassLessons.find((l) => l.id === req.params.id);
    if (!lesson) return res.status(404).json({ error: 'Lesson not found.' });

    let prog = db.preClassProgress.find(
      (p) => p.lessonId === lesson.id && p.studentUserId === req.auth!.userId
    );
    if (!prog) {
      prog = {
        id: uid('pcp'),
        lessonId: lesson.id,
        studentUserId: req.auth!.userId,
        completedMaterialIds: [],
        completedLinkIds: [],
        exerciseAnswers: {},
        autoScore: null,
        maxScore: 0,
        completed: false,
      };
      db.preClassProgress.push(prog);
    }

    if (Array.isArray(req.body?.completedMaterialIds)) {
      prog.completedMaterialIds = req.body.completedMaterialIds;
    }
    if (Array.isArray(req.body?.completedLinkIds)) {
      prog.completedLinkIds = req.body.completedLinkIds;
    }
    if (req.body?.exerciseAnswers && typeof req.body.exerciseAnswers === 'object') {
      prog.exerciseAnswers = req.body.exerciseAnswers;
    }

    const { autoScore, maxScore } = autoGradeExercises(lesson.exercises, prog.exerciseAnswers);
    prog.autoScore = autoScore;
    prog.maxScore = maxScore;

    let activityToBroadcast = null;
    if (req.body?.submit) {
      prog.completed = true;
      prog.submittedAt = new Date().toISOString();
      const stu = db.users.find((u) => u.id === req.auth!.userId);
      const cls = db.classes.find((c) => c.id === lesson.classId);
      if (stu) {
        activityToBroadcast = recordActivityEvent(db, {
          eventType: 'pre_class_completed',
          classId: lesson.classId,
          className: cls?.name || 'Class',
          studentUserId: stu.id,
          studentName: stu.name,
          assignmentType: 'pre_class',
          targetId: lesson.id,
          targetTitle: lesson.title,
          summary: `${stu.name} completed pre-class exercises`,
          scoreDisplay: `${autoScore}/${maxScore}`,
        });
      }
    } else if (typeof req.body?.completed === 'boolean') {
      prog.completed = req.body.completed;
    }

    writeDB(db);
    if (activityToBroadcast) {
      broadcastActivityEvent(activityToBroadcast);
    }
    res.json({ progress: prog });
  });

  // ---------------- POST-CLASS ASSIGNMENTS & SUBMISSIONS ----------------

  router.post('/post-class', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const b = req.body;
    if (!b?.title || !b?.classId) {
      return res.status(400).json({ error: 'Assignment title and class are required.' });
    }
    const assignmentId = uid('post');
    const nowIso = new Date().toISOString();

    const matchedRubricTemplate = b.rubricTemplateId
      ? db.rubricTemplates.find((r) => r.id === b.rubricTemplateId)
      : undefined;

    const syncedRubric =
      Array.isArray(b.rubric) && b.rubric.length > 0
        ? b.rubric
        : matchedRubricTemplate
        ? matchedRubricTemplate.criteria.map((c) => ({
            id: uid('rub'),
            criterion: c.name,
            maxPoints: c.weightPercent,
            description: c.description,
          }))
        : [];

    const assignment = {
      id: assignmentId,
      classId: b.classId,
      targetStudentIds: Array.isArray(b.targetStudentIds) && b.targetStudentIds.length ? b.targetStudentIds : ('all' as const),
      title: String(b.title).trim(),
      category: b.category || 'speaking',
      instructions: String(b.instructions || '').trim(),
      deadline: b.deadline || new Date(Date.now() + 5 * 86400000).toISOString(),
      requirements: String(b.requirements || '').trim(),
      allowResubmit: b.allowResubmit !== false,
      aiEnabled: b.aiEnabled !== false,
      rubricTemplateId: matchedRubricTemplate?.id,
      rubric: syncedRubric,
      supplementaryMaterials: Array.isArray(b.supplementaryMaterials) ? b.supplementaryMaterials : [],
      externalLinkIds: Array.isArray(b.externalLinkIds) ? b.externalLinkIds : [],
      status: (b.status === 'draft' ? 'draft' : 'published') as 'draft' | 'published',
      createdAt: nowIso,
    };

    if (Array.isArray(b.newLinks)) {
      for (const rawLnk of b.newLinks) {
        const meta = parseAndValidateExternalUrl(rawLnk.url || '');
        if (!meta.valid) continue;
        const linkId = uid('lnk');
        db.externalLinks.unshift({
          id: linkId,
          title: rawLnk.title || meta.platformType,
          url: meta.normalizedUrl,
          description: rawLnk.description || '',
          platformType: meta.platformType,
          domain: meta.domain,
          thumbnailUrl: meta.thumbnailUrl,
          embedUrl: meta.embedUrl,
          canEmbed: meta.canEmbed,
          categorySkill: rawLnk.categorySkill || 'General',
          folder: rawLnk.folder || 'Assignment Resources',
          tags: Array.isArray(rawLnk.tags) ? rawLnk.tags : [],
          inLibrary: Boolean(rawLnk.saveToLibrary ?? true),
          classId: b.classId,
          attachTo: 'post_class',
          targetId: assignmentId,
          visibleToStudents: rawLnk.visibleToStudents ?? true,
          createdAt: nowIso,
        });
        assignment.externalLinkIds.push(linkId);
      }
    }

    db.postClassAssignments.unshift(assignment);

    if (assignment.status === 'published') {
      const enrolled = db.enrollments.filter((e) => e.classId === assignment.classId && e.status === 'approved');
      for (const e of enrolled) {
        if (assignment.targetStudentIds === 'all' || assignment.targetStudentIds.includes(e.studentUserId)) {
          addNotification(
            db,
            e.studentUserId,
            `New Post-Class Assignment: ${assignment.title}`,
            `Assigned by Ms. Hung (${assignment.category}). Due ${new Date(assignment.deadline).toLocaleDateString()}.`,
            'post_class',
            'post-class'
          );
        }
      }
    }

    writeDB(db);
    res.status(201).json({ assignment });
  });

  router.put('/post-class/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const a = db.postClassAssignments.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: 'Assignment not found.' });
    const b = req.body;
    if (b.title !== undefined) a.title = String(b.title).trim();
    if (b.instructions !== undefined) a.instructions = String(b.instructions).trim();
    if (b.deadline !== undefined) a.deadline = b.deadline;
    if (b.requirements !== undefined) a.requirements = String(b.requirements).trim();
    if (typeof b.aiEnabled === 'boolean') a.aiEnabled = b.aiEnabled;
    if (typeof b.allowResubmit === 'boolean') a.allowResubmit = b.allowResubmit;
    if (b.status === 'published' || b.status === 'draft') a.status = b.status;
    if (b.rubricTemplateId !== undefined) a.rubricTemplateId = b.rubricTemplateId || undefined;
    if (Array.isArray(b.rubric)) a.rubric = b.rubric;
    if (Array.isArray(b.supplementaryMaterials)) a.supplementaryMaterials = b.supplementaryMaterials;
    if (Array.isArray(b.externalLinkIds)) a.externalLinkIds = b.externalLinkIds;
    writeDB(db);
    res.json({ assignment: a });
  });

  router.delete('/post-class/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    db.postClassAssignments = db.postClassAssignments.filter((x) => x.id !== req.params.id);
    writeDB(db);
    res.json({ ok: true });
  });

  router.post('/submissions/:assignmentId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const assignment = db.postClassAssignments.find((a) => a.id === req.params.assignmentId);
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

    const student = db.users.find((u) => u.id === req.auth!.userId);
    if (!student) return res.status(404).json({ error: 'Student not found.' });

    const isEnrolled = db.enrollments.some(
      (e) =>
        e.classId === assignment.classId &&
        e.studentUserId === student.id &&
        e.status === 'approved'
    );
    if (!isEnrolled && req.auth!.role !== 'teacher') {
      return res.status(403).json({ error: 'You are not enrolled in this class.' });
    }

    let sub: Submission | undefined = db.submissions.find(
      (s) => s.assignmentId === assignment.id && s.studentUserId === student.id
    );

    const maxScore = assignment.rubric.reduce((sum, r) => sum + (Number(r.maxPoints) || 0), 0) || 100;
    const nowIso = new Date().toISOString();
    const action = req.body?.action === 'submit' ? 'submit' : 'draft';

    if (sub && sub.submittedAt && !assignment.allowResubmit && sub.status !== 'revision_requested' && action === 'submit') {
      return res.status(403).json({ error: 'Resubmission is disabled for this assignment.' });
    }

    const textContent = req.body?.textContent !== undefined ? String(req.body.textContent) : sub?.textContent;
    const wordCount = textContent
      ? textContent.trim().split(/\s+/).filter(Boolean).length
      : 0;
    const transcript = req.body?.transcript !== undefined ? String(req.body.transcript) : sub?.transcript;
    const mediaFiles: MaterialItem[] = Array.isArray(req.body?.mediaFiles)
      ? req.body.mediaFiles
      : sub?.mediaFiles || [];
    const completedLinkIds: string[] = Array.isArray(req.body?.completedLinkIds)
      ? req.body.completedLinkIds
      : sub?.completedLinkIds || [];

    const isLate = action === 'submit' && new Date(assignment.deadline).getTime() < Date.now();
    const nextStatus: Submission['status'] =
      action === 'submit' ? (isLate ? 'late' : 'submitted') : sub?.status === 'submitted' ? 'submitted' : 'in_progress';

    if (!sub) {
      sub = {
        id: uid('sub'),
        assignmentId: assignment.id,
        studentUserId: student.id,
        classId: assignment.classId,
        status: nextStatus,
        textContent,
        wordCount,
        transcript,
        mediaFiles,
        completedLinkIds,
        submittedAt: action === 'submit' ? nowIso : undefined,
        updatedAt: nowIso,
        versions: [],
        maxScore,
        aiReleasedToStudent: false,
      };
      db.submissions.unshift(sub);
    } else {
      sub.status = nextStatus;
      sub.textContent = textContent;
      sub.wordCount = wordCount;
      sub.transcript = transcript;
      sub.mediaFiles = mediaFiles;
      sub.completedLinkIds = completedLinkIds;
      if (action === 'submit') {
        sub.submittedAt = nowIso;
      }
      sub.updatedAt = nowIso;
    }

    let activityToBroadcast = null;
    if (action === 'submit') {
      sub.versions.push({
        versionNumber: sub.versions.length + 1,
        textContent,
        wordCount,
        transcript,
        mediaFiles,
        savedAt: nowIso,
      });

      const teacher = db.users.find((u) => u.role === 'teacher');
      if (teacher) {
        addNotification(
          db,
          teacher.id,
          isLate
            ? `Late Submission from ${student.name}`
            : `New Submission from ${student.name}`,
          `${student.name} submitted "${assignment.title}".`,
          'submission',
          'submissions'
        );
      }
      const cls = db.classes.find((c) => c.id === assignment.classId);
      activityToBroadcast = recordActivityEvent(db, {
        eventType: 'post_class_submitted',
        classId: assignment.classId,
        className: cls?.name || 'Class',
        studentUserId: student.id,
        studentName: student.name,
        assignmentType: assignment.category,
        targetId: sub.id,
        targetTitle: assignment.title,
        summary: `${student.name} submitted ${assignment.category} work${isLate ? ' (Late)' : ''}`,
      });
    }

    writeDB(db);
    if (activityToBroadcast) {
      broadcastActivityEvent(activityToBroadcast);
    }
    res.json({ submission: sub });
  });

  // ---------------- AI FEEDBACK & TEACHER REVIEW ----------------

  router.post(
    '/submissions/:id/ai-analyze',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const db = readDB();
        const sub = db.submissions.find((s) => s.id === req.params.id);
        if (!sub) return res.status(404).json({ error: 'Submission not found.' });
        const assignment = db.postClassAssignments.find((a) => a.id === sub.assignmentId);
        if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
        if (!assignment.aiEnabled) {
          return res.status(400).json({ error: 'AI feedback is disabled for this assignment.' });
        }
        const student = db.users.find((u) => u.id === sub.studentUserId);
        const cls = db.classes.find((c) => c.id === sub.classId);

        const customRubric = assignment.rubricTemplateId
          ? db.rubricTemplates.find((r) => r.id === assignment.rubricTemplateId)
          : db.rubricTemplates.find((r) => r.category === assignment.category);

        let mediaFilePath: string | undefined;
        let mediaMimeType: string | undefined;
        let mediaFileName: string | undefined;
        if (sub.mediaFiles.length > 0) {
          const firstMedia = sub.mediaFiles[0];
          const storedName = decodeURIComponent(firstMedia.url.split('/').pop() || '');
          const candidatePath = path.resolve(UPLOADS_DIR, storedName);
          if (candidatePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(candidatePath)) {
            mediaFilePath = candidatePath;
            mediaMimeType = firstMedia.mimeType;
            mediaFileName = firstMedia.fileName;
          }
        }

        const aiResult = await runSubmissionAIAnalysis({
          category: assignment.category,
          studentName: student?.name || 'Student',
          assignmentTitle: assignment.title,
          instructions: assignment.instructions,
          textContent: sub.textContent,
          transcript: sub.transcript,
          mediaFilePath,
          mediaMimeType,
          mediaFileName,
          customRubric,
          fallbackRubric: assignment.rubric,
        });

        sub.aiFeedbackDraft = aiResult;
        sub.updatedAt = new Date().toISOString();

        const actEvent = recordActivityEvent(db, {
          eventType: 'ai_feedback_generated',
          classId: sub.classId,
          className: cls?.name || 'Class',
          studentUserId: sub.studentUserId,
          studentName: student?.name || 'Student',
          assignmentType: assignment.category,
          targetId: sub.id,
          targetTitle: assignment.title,
          summary: `AI generated rubric-aligned draft feedback for ${student?.name || 'Student'}`,
          scoreDisplay: `${aiResult.suggestedScores.overallSuggested}/100 (AI)`,
        });

        writeDB(db);
        broadcastActivityEvent(actEvent);
        res.json({ submission: sub, aiFeedback: aiResult });
      } catch (error: any) {
        console.error('AI analysis error:', error);
        res.status(500).json({
          error: error?.message || 'Failed to generate AI feedback.',
        });
      }
    }
  );

  router.put('/submissions/:id/review', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const sub = db.submissions.find((s) => s.id === req.params.id);
    if (!sub) return res.status(404).json({ error: 'Submission not found.' });
    const assignment = db.postClassAssignments.find((a) => a.id === sub.assignmentId);
    const student = db.users.find((u) => u.id === sub.studentUserId);
    const cls = db.classes.find((c) => c.id === sub.classId);

    const {
      teacherScore,
      teacherComments,
      aiFeedbackDraft,
      action,
    } = req.body as {
      teacherScore?: number;
      teacherComments?: string;
      aiFeedbackDraft?: AIFeedbackPayload;
      action?: 'save_draft' | 'release' | 'request_revision';
    };

    if (teacherScore !== undefined && teacherScore !== null && !Number.isNaN(Number(teacherScore))) {
      sub.teacherScore = Number(teacherScore);
    }
    if (teacherComments !== undefined) {
      sub.teacherComments = String(teacherComments);
    }
    if (aiFeedbackDraft) {
      sub.aiFeedbackDraft = aiFeedbackDraft;
    }

    const nowIso = new Date().toISOString();
    sub.updatedAt = nowIso;
    let activityToBroadcast = null;

    if (action === 'release') {
      if (sub.aiFeedbackDraft) {
        sub.aiFeedbackReleased = sub.aiFeedbackDraft;
        sub.aiReleasedToStudent = true;
      }
      sub.status = 'reviewed';
      sub.reviewedAt = nowIso;
      addNotification(
        db,
        sub.studentUserId,
        `Feedback Available: ${assignment?.title || 'Assignment'}`,
        `Ms. Hung reviewed your submission${sub.aiReleasedToStudent ? ' and released AI language feedback' : ''}.`,
        'feedback',
        'ai-feedback'
      );
      activityToBroadcast = recordActivityEvent(db, {
        eventType: 'ai_feedback_released',
        classId: sub.classId,
        className: cls?.name || 'Class',
        studentUserId: sub.studentUserId,
        studentName: student?.name || 'Student',
        assignmentType: assignment?.category || 'writing',
        targetId: sub.id,
        targetTitle: assignment?.title || 'Assignment',
        summary: `Feedback released to ${student?.name || 'Student'}`,
        scoreDisplay:
          sub.teacherScore !== undefined ? `${sub.teacherScore}/${sub.maxScore}` : undefined,
      });
    } else if (action === 'request_revision') {
      sub.status = 'revision_requested';
      sub.reviewedAt = nowIso;
      addNotification(
        db,
        sub.studentUserId,
        `Revision Requested: ${assignment?.title || 'Assignment'}`,
        `Ms. Hung asked you to revise and resubmit your work. Check her comments for guidance.`,
        'revision',
        'post-class'
      );
    }

    writeDB(db);
    if (activityToBroadcast) {
      broadcastActivityEvent(activityToBroadcast);
    }
    res.json({ submission: sub });
  });

  // ---------------- LEARNING LINKS & RESOURCES ----------------

  router.post('/links/preview', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const meta = parseAndValidateExternalUrl(String(req.body?.url || ''));
    if (!meta.valid) {
      return res.status(400).json({ error: meta.error || 'Invalid URL.' });
    }
    res.json({ preview: meta });
  });

  router.post('/links', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const b = req.body;
    const meta = parseAndValidateExternalUrl(String(b?.url || ''));
    if (!meta.valid) {
      return res.status(400).json({ error: meta.error || 'Invalid URL.' });
    }

    const linkId = uid('lnk');
    const link = {
      id: linkId,
      title: String(b.title || meta.platformType).trim(),
      url: meta.normalizedUrl,
      description: String(b.description || '').trim(),
      platformType: meta.platformType,
      domain: meta.domain,
      thumbnailUrl: meta.thumbnailUrl,
      embedUrl: meta.embedUrl,
      canEmbed: b.allowEmbed === false ? false : meta.canEmbed,
      categorySkill: b.categorySkill || 'General',
      folder: String(b.folder || 'Core Curriculum').trim(),
      tags: Array.isArray(b.tags)
        ? b.tags
        : String(b.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
      inLibrary: b.inLibrary !== false,
      classId: b.classId || undefined,
      attachTo: b.attachTo || 'library',
      targetId: b.targetId || undefined,
      visibleToStudents: b.visibleToStudents !== false,
      availableFrom: b.availableFrom || undefined,
      availableUntil: b.availableUntil || undefined,
      createdAt: new Date().toISOString(),
    };

    db.externalLinks.unshift(link);

    if (link.attachTo === 'pre_class' && link.targetId) {
      const lesson = db.preClassLessons.find((l) => l.id === link.targetId);
      if (lesson && !lesson.externalLinkIds.includes(linkId)) {
        lesson.externalLinkIds.push(linkId);
      }
    } else if (link.attachTo === 'post_class' && link.targetId) {
      const assign = db.postClassAssignments.find((a) => a.id === link.targetId);
      if (assign && !assign.externalLinkIds.includes(linkId)) {
        assign.externalLinkIds.push(linkId);
      }
    }

    writeDB(db);
    res.status(201).json({ link });
  });

  router.put('/links/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const link = db.externalLinks.find((l) => l.id === req.params.id);
    if (!link) return res.status(404).json({ error: 'Learning resource not found.' });
    const b = req.body;
    if (b.url && b.url !== link.url) {
      const meta = parseAndValidateExternalUrl(String(b.url));
      if (!meta.valid) return res.status(400).json({ error: meta.error });
      link.url = meta.normalizedUrl;
      link.domain = meta.domain;
      link.platformType = meta.platformType;
      link.thumbnailUrl = meta.thumbnailUrl;
      link.embedUrl = meta.embedUrl;
      link.canEmbed = meta.canEmbed;
    }
    if (b.title !== undefined) link.title = String(b.title).trim();
    if (b.description !== undefined) link.description = String(b.description).trim();
    if (b.categorySkill !== undefined) link.categorySkill = b.categorySkill;
    if (b.folder !== undefined) link.folder = String(b.folder).trim();
    if (Array.isArray(b.tags)) link.tags = b.tags;
    if (typeof b.visibleToStudents === 'boolean') link.visibleToStudents = b.visibleToStudents;
    if (typeof b.inLibrary === 'boolean') link.inLibrary = b.inLibrary;
    if (b.availableFrom !== undefined) link.availableFrom = b.availableFrom || undefined;
    if (b.availableUntil !== undefined) link.availableUntil = b.availableUntil || undefined;
    writeDB(db);
    res.json({ link });
  });

  router.delete('/links/:id', requireAuth, requireTeacher, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const id = req.params.id;
    db.externalLinks = db.externalLinks.filter((l) => l.id !== id);
    db.preClassLessons.forEach((l) => {
      l.externalLinkIds = l.externalLinkIds.filter((x) => x !== id);
    });
    db.postClassAssignments.forEach((a) => {
      a.externalLinkIds = a.externalLinkIds.filter((x) => x !== id);
    });
    writeDB(db);
    res.json({ ok: true });
  });

  // ---------------- NOTIFICATIONS & PROFILE ----------------

  router.post('/notifications/mark-read', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const targetId = req.body?.id;
    db.notifications.forEach((n) => {
      if (n.userId === req.auth!.userId) {
        if (!targetId || n.id === targetId) n.read = true;
      }
    });
    writeDB(db);
    res.json({ ok: true });
  });

  router.put('/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = readDB();
    const user = db.users.find((u) => u.id === req.auth!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (req.body?.name) user.name = String(req.body.name).trim();
    if (req.body?.email) user.email = String(req.body.email).trim().toLowerCase();
    if (req.body?.newPassword && String(req.body.newPassword).length >= 6) {
      user.passwordHash = hashPassword(String(req.body.newPassword));
      user.needsActivation = false;
    }
    writeDB(db);
    res.json({ user: sanitizeUser(user) });
  });

  return router;
}
