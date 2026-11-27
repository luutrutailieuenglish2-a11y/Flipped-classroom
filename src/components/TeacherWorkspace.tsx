import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  apiFetch,
  formatDateShort,
  formatDateTime,
  parseStudentCsv,
  ParsedCsvStudent,
  uploadFile,
} from '../lib/api';
import {
  getAccentPalette,
  getHeroGradientStyle,
  getWallpaperImageOverlayStyle,
  getWallpaperWrapperStyle,
} from '../lib/theme';
import {
  ActivityEvent,
  AssignmentCategory,
  ClassGroup,
  MaterialItem,
  PostClassAssignment,
  RubricCriterion,
  Submission,
  User,
  WorkspaceSnapshot,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { PreClassModule } from './PreClassModule';
import { LearningResourcesManager } from './LearningResourcesManager';
import {
  DraftNewLink,
  ExternalLinkCard,
  InlineLinkInserter,
  MaterialPreviewCard,
} from './ResourceCards';
import { AIFeedbackView } from './AIFeedbackView';
import { LiveActivityFeed } from './LiveActivityFeed';
import { RubricBuilder } from './RubricBuilder';
import { DesignCustomizer } from './DesignCustomizer';

export type TeacherTab =
  | 'dashboard'
  | 'classes'
  | 'students'
  | 'pre-class'
  | 'post-class'
  | 'submissions'
  | 'ai-feedback'
  | 'rubrics'
  | 'resources'
  | 'analytics'
  | 'design'
  | 'notifications'
  | 'settings';

interface TeacherWorkspaceProps {
  snapshot: WorkspaceSnapshot;
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
}

export const TeacherWorkspace: React.FC<TeacherWorkspaceProps> = ({
  snapshot,
  onRefresh,
  onSignOut,
}) => {
  const [tab, setTab] = useState<TeacherTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    user,
    classes,
    enrollments,
    students,
    preClassLessons,
    preClassProgress,
    postClassAssignments,
    submissions,
    externalLinks,
    notifications,
    activityFeed,
    rubricTemplates,
    siteDesign,
  } = snapshot;

  const palette = getAccentPalette(siteDesign);
  const heroGradient = getHeroGradientStyle(palette);
  const wallpaperStyle = getWallpaperWrapperStyle(siteDesign);
  const wallpaperOverlayStyle = getWallpaperImageOverlayStyle(siteDesign);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Computed Dashboard Metrics ---
  const activeAssignments = postClassAssignments.filter((a) => a.status === 'published');
  const pendingReviewSubs = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'late'
  );
  const awaitingFeedbackSubs = submissions.filter(
    (s) => (s.status === 'submitted' || s.status === 'late') && !s.aiReleasedToStudent
  );
  const totalExpectedSubmissions = useMemo(() => {
    let expected = 0;
    for (const a of activeAssignments) {
      if (a.targetStudentIds === 'all') {
        expected += enrollments.filter(
          (e) => e.classId === a.classId && e.status === 'approved'
        ).length;
      } else {
        expected += a.targetStudentIds.length;
      }
    }
    return expected;
  }, [activeAssignments, enrollments]);
  const submittedCount = submissions.filter((s) => Boolean(s.submittedAt)).length;
  const pendingSubmissionCount = Math.max(0, totalExpectedSubmissions - submittedCount);

  // --- Classes State ---
  const [showClassForm, setShowClassForm] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassGroup | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsDesc, setClsDesc] = useState('');
  const [clsYear, setClsYear] = useState('2026–2027');
  const [clsLevel, setClsLevel] = useState('B1 Intermediate');
  const [clsCode, setClsCode] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // --- Students State ---
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showImportCsv, setShowImportCsv] = useState(false);
  const [stuName, setStuName] = useState('');
  const [stuId, setStuId] = useState('');
  const [stuEmail, setStuEmail] = useState('');
  const [stuClassId, setStuClassId] = useState(classes[0]?.id || '');
  const [stuPassword, setStuPassword] = useState('');
  const [csvClassId, setCsvClassId] = useState(classes[0]?.id || '');
  const [csvRawText, setCsvRawText] = useState('');
  const [parsedCsvRows, setParsedCsvRows] = useState<ParsedCsvStudent[]>([]);
  const [selectedStudentProfile, setSelectedStudentProfile] = useState<User | null>(null);
  const [editingStudent, setEditingStudent] = useState<User | null>(null);

  // --- Post-Class Assignment Builder State ---
  const [showPostForm, setShowPostForm] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postClassId, setPostClassId] = useState(classes[0]?.id || '');
  const [postCategory, setPostCategory] = useState<AssignmentCategory>('speaking');
  const [postInstructions, setPostInstructions] = useState('');
  const [postRequirements, setPostRequirements] = useState('');
  const [postDeadline, setPostDeadline] = useState(
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  );
  const [postAllowResubmit, setPostAllowResubmit] = useState(true);
  const [postAiEnabled, setPostAiEnabled] = useState(true);
  const [postTargetMode, setPostTargetMode] = useState<'all' | 'selected'>('all');
  const [postTargetIds, setPostTargetIds] = useState<string[]>([]);
  const [postRubricTemplateId, setPostRubricTemplateId] = useState<string>('');
  const [postRubric, setPostRubric] = useState<RubricCriterion[]>([
    { id: 'r1', criterion: 'Language Accuracy', maxPoints: 50, description: 'Grammar & vocabulary control' },
    { id: 'r2', criterion: 'Task & Communication', maxPoints: 50, description: 'Clarity and completeness' },
  ]);
  const [postSupFiles, setPostSupFiles] = useState<MaterialItem[]>([]);
  const [postLibraryLinkIds, setPostLibraryLinkIds] = useState<string[]>([]);
  const [postNewLinks, setPostNewLinks] = useState<DraftNewLink[]>([]);
  const [uploadingSup, setUploadingSup] = useState(false);

  // --- Submissions Filter & Review Console ---
  const [subFilterClass, setSubFilterClass] = useState('all');
  const [subFilterCategory, setSubFilterCategory] = useState('all');
  const [subFilterStatus, setSubFilterStatus] = useState('all');
  const [subFilterFeedback, setSubFilterFeedback] = useState('all');
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);

  // --- Settings ---
  const [profileName, setProfileName] = useState(user.name);
  const [profileEmail, setProfileEmail] = useState(user.email);
  const [profileNewPass, setProfileNewPass] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const notifyUser = (msg: string) => {
    setToast(msg);
    setErrorMsg(null);
    window.setTimeout(() => setToast(null), 4000);
  };

  // --- Class CRUD Handlers ---
  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editingClass) {
        await apiFetch(`/api/classes/${editingClass.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: clsName,
            description: clsDesc,
            academicYear: clsYear,
            level: clsLevel,
          }),
        });
        notifyUser('Class updated.');
      } else {
        await apiFetch('/api/classes', {
          method: 'POST',
          body: JSON.stringify({
            name: clsName,
            description: clsDesc,
            academicYear: clsYear,
            level: clsLevel,
            classCode: clsCode || undefined,
          }),
        });
        notifyUser('New class created.');
      }
      setShowClassForm(false);
      setEditingClass(null);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRegenerateCode = async (cls: ClassGroup) => {
    await apiFetch(`/api/classes/${cls.id}`, {
      method: 'PUT',
      body: JSON.stringify({ regenerateCode: true }),
    });
    await onRefresh();
    notifyUser(`Generated new code for ${cls.name}.`);
  };

  const handleDeleteClass = async (id: string) => {
    await apiFetch(`/api/classes/${id}`, { method: 'DELETE' });
    await onRefresh();
    notifyUser('Class removed.');
  };

  const handleEnrollmentDecision = async (enrollmentId: string, decision: 'approve' | 'reject') => {
    await apiFetch(`/api/enrollments/${enrollmentId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await onRefresh();
    notifyUser(decision === 'approve' ? 'Student approved into class.' : 'Join request declined.');
  };

  // --- Student CRUD & CSV Handlers ---
  const handleAddOrUpdateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editingStudent) {
        await apiFetch(`/api/students/${editingStudent.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: stuName,
            studentId: stuId,
            email: stuEmail,
            newPassword: stuPassword || undefined,
            classIds: stuClassId ? [stuClassId] : [],
          }),
        });
        notifyUser('Student details updated.');
      } else {
        await apiFetch('/api/students', {
          method: 'POST',
          body: JSON.stringify({
            name: stuName,
            studentId: stuId,
            email: stuEmail,
            classId: stuClassId,
            password: stuPassword || undefined,
          }),
        });
        notifyUser('Student added.');
      }
      setShowAddStudent(false);
      setEditingStudent(null);
      setStuName('');
      setStuId('');
      setStuEmail('');
      setStuPassword('');
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvRawText(text);
    setParsedCsvRows(parseStudentCsv(text));
    e.target.value = '';
  };

  const handleImportCsvSubmit = async () => {
    if (!parsedCsvRows.length) return;
    try {
      const res = await apiFetch<{ addedCount: number; enrolledCount: number }>(
        '/api/students/import',
        {
          method: 'POST',
          body: JSON.stringify({ classId: csvClassId, rows: parsedCsvRows }),
        }
      );
      setShowImportCsv(false);
      setCsvRawText('');
      setParsedCsvRows([]);
      await onRefresh();
      notifyUser(`Imported ${res.addedCount} new students and enrolled ${res.enrolledCount} into class.`);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRemoveStudent = async (id: string) => {
    await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
    if (selectedStudentProfile?.id === id) setSelectedStudentProfile(null);
    await onRefresh();
    notifyUser('Student removed from roster.');
  };

  // --- Post-Class Assignment Handlers ---
  const openNewPostForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostClassId(classes[0]?.id || '');
    setPostCategory('speaking');
    setPostInstructions('');
    setPostRequirements('');
    setPostDeadline(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
    setPostAllowResubmit(true);
    setPostAiEnabled(true);
    setPostTargetMode('all');
    setPostTargetIds([]);
    setPostRubricTemplateId('');
    setPostSupFiles([]);
    setPostLibraryLinkIds([]);
    setPostNewLinks([]);
    setShowPostForm(true);
  };

  const openEditPostForm = (a: PostClassAssignment) => {
    setEditingPostId(a.id);
    setPostTitle(a.title);
    setPostClassId(a.classId);
    setPostCategory(a.category);
    setPostInstructions(a.instructions);
    setPostRequirements(a.requirements);
    setPostDeadline(a.deadline.slice(0, 10));
    setPostAllowResubmit(a.allowResubmit);
    setPostAiEnabled(a.aiEnabled);
    setPostTargetMode(a.targetStudentIds === 'all' ? 'all' : 'selected');
    setPostTargetIds(a.targetStudentIds === 'all' ? [] : a.targetStudentIds);
    setPostRubricTemplateId(a.rubricTemplateId || '');
    setPostRubric(a.rubric);
    setPostSupFiles(a.supplementaryMaterials);
    setPostLibraryLinkIds(a.externalLinkIds);
    setPostNewLinks([]);
    setShowPostForm(true);
  };

  const handleSavePostAssignment = async (status: 'draft' | 'published') => {
    setErrorMsg(null);
    try {
      const payload = {
        title: postTitle,
        classId: postClassId,
        category: postCategory,
        instructions: postInstructions,
        requirements: postRequirements,
        deadline: new Date(postDeadline).toISOString(),
        allowResubmit: postAllowResubmit,
        aiEnabled: postAiEnabled,
        targetStudentIds: postTargetMode === 'all' ? 'all' : postTargetIds,
        rubricTemplateId: postRubricTemplateId || undefined,
        rubric: postRubric,
        supplementaryMaterials: postSupFiles,
        externalLinkIds: postLibraryLinkIds,
        newLinks: postNewLinks,
        status,
      };
      if (editingPostId) {
        await apiFetch(`/api/post-class/${editingPostId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notifyUser('Assignment updated.');
      } else {
        await apiFetch('/api/post-class', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifyUser(status === 'published' ? 'Assignment published to students.' : 'Draft saved.');
      }
      setShowPostForm(false);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeletePost = async (id: string) => {
    await apiFetch(`/api/post-class/${id}`, { method: 'DELETE' });
    await onRefresh();
    notifyUser('Assignment deleted.');
  };

  // --- Filtered Students ---
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentClassFilter !== 'all') {
        const inCls = enrollments.some(
          (e) =>
            e.studentUserId === s.id &&
            e.classId === studentClassFilter &&
            e.status === 'approved'
        );
        if (!inCls) return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.studentId || '').toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [students, studentClassFilter, studentSearch, enrollments]);

  // --- Filtered Submissions ---
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      const assign = postClassAssignments.find((a) => a.id === s.assignmentId);
      if (subFilterClass !== 'all' && s.classId !== subFilterClass) return false;
      if (subFilterCategory !== 'all' && assign?.category !== subFilterCategory) return false;
      if (subFilterStatus !== 'all' && s.status !== subFilterStatus) return false;
      if (subFilterFeedback === 'released' && !s.aiReleasedToStudent) return false;
      if (subFilterFeedback === 'pending' && s.aiReleasedToStudent) return false;
      return true;
    });
  }, [
    submissions,
    postClassAssignments,
    subFilterClass,
    subFilterCategory,
    subFilterStatus,
    subFilterFeedback,
  ]);

  const activeSubmission = submissions.find((s) => s.id === activeSubmissionId) || null;
  const activeSubAssignment = activeSubmission
    ? postClassAssignments.find((a) => a.id === activeSubmission.assignmentId) || null
    : null;

  const navItems: Array<{ id: TeacherTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'classes', label: 'My Classes', icon: <FolderOpen className="w-5 h-5" /> },
    { id: 'students', label: 'Students', icon: <Users className="w-5 h-5" /> },
    { id: 'pre-class', label: 'Pre-Class Materials', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'post-class', label: 'Post-Class Assignments', icon: <ClipboardList className="w-5 h-5" /> },
    {
      id: 'submissions',
      label: 'Student Submissions',
      icon: <FileCheck2 className="w-5 h-5" />,
      badge: pendingReviewSubs.length || undefined,
    },
    { id: 'ai-feedback', label: 'AI Feedback', icon: <Sparkles className="w-5 h-5" /> },
    { id: 'rubrics', label: 'AI Rubric Builder', icon: <Sliders className="w-5 h-5" /> },
    { id: 'resources', label: 'Learning Resources', icon: <Bookmark className="w-5 h-5" /> },
    { id: 'analytics', label: 'Progress & Analytics', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'design', label: 'Site Design', icon: <Palette className="w-5 h-5" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-5 h-5" />,
      badge: unreadCount || undefined,
    },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  const handleNavigateFromActivity = (ev: ActivityEvent) => {
    if (ev.eventType === 'pre_class_completed') {
      setTab('pre-class');
      return;
    }
    const matchingSub = submissions.find(
      (s) => s.id === ev.targetId || (s.assignmentId === ev.targetId && s.studentUserId === ev.studentUserId)
    );
    if (matchingSub) {
      setActiveSubmissionId(matchingSub.id);
      setTab('submissions');
    } else {
      setTab('submissions');
    }
  };

  const getStudentStats = (studentId: string) => {
    const stuSubs = submissions.filter((s) => s.studentUserId === studentId);
    const stuEnr = enrollments.filter((e) => e.studentUserId === studentId && e.status === 'approved');
    const stuClassIds = new Set(stuEnr.map((e) => e.classId));
    const assignedCount = postClassAssignments.filter(
      (a) => a.status === 'published' && stuClassIds.has(a.classId)
    ).length;
    const completedCount = stuSubs.filter((s) => Boolean(s.submittedAt)).length;
    const rate = assignedCount > 0 ? Math.round((completedCount / assignedCount) * 100) : 0;
    const preDone = preClassProgress.filter(
      (p) => p.studentUserId === studentId && p.completed
    ).length;
    return { stuSubs, stuEnr, assignedCount, completedCount, rate, preDone };
  };

  return (
    <div className="min-h-screen flex relative" style={wallpaperStyle}>
      {wallpaperOverlayStyle && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0"
          style={wallpaperOverlayStyle}
        />
      )}
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-white/95 backdrop-blur-md border-r border-slate-200/90 z-20 shadow-xs">
        <div className="p-5 border-b border-slate-200">
          <BrandLogo
            title={siteDesign.siteTitle}
            tagline={siteDesign.siteTagline}
            primaryColor={palette.primary}
            secondaryColor={palette.secondary}
            accentColor={palette.badgeText}
          />
        </div>

        <nav className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setActiveSubmissionId(null);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${
                tab === item.id
                  ? 'text-white shadow-sm'
                  : 'text-slate-700 hover:bg-sky-50/80 hover:text-slate-900'
              }`}
              style={tab === item.id ? heroGradient : undefined}
            >
              <span className="flex items-center gap-3 truncate">
                {item.icon}
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                    tab === item.id ? 'bg-white/20 text-white' : ''
                  }`}
                  style={
                    tab !== item.id
                      ? { backgroundColor: palette.tintBg, color: palette.primary }
                      : undefined
                  }
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <img
              src={siteDesign.teacherAvatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: palette.primary }}>
                {user.name}
              </p>
              <p className="text-xs font-medium text-slate-600 truncate">Teacher · Admin</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2.5 px-4 text-sm font-semibold text-slate-700 hover:text-slate-950 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-76 max-w-full bg-white h-full flex flex-col border-r border-slate-200 z-50">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <BrandLogo
                title={siteDesign.siteTitle}
                tagline={siteDesign.siteTagline}
                primaryColor={palette.primary}
                secondaryColor={palette.secondary}
                accentColor={palette.badgeText}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setActiveSubmissionId(null);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold ${
                    tab === item.id
                      ? 'text-white'
                      : 'text-slate-700 hover:bg-sky-50'
                  }`}
                  style={tab === item.id ? heroGradient : undefined}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="font-mono-tabular text-xs font-bold">{item.badge}</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 rounded-xl"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 lg:pl-72 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-slate-700"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-600 truncate">
                Teacher Workspace /{' '}
                <span className="font-bold" style={{ color: palette.primary }}>
                  {navItems.find((n) => n.id === tab)?.label}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold hover:bg-sky-50 inline-flex items-center gap-2 whitespace-nowrap min-h-[40px]"
              style={{ color: palette.primary }}
            >
              <Bell className="w-4 h-4" style={{ color: palette.secondary }} />
              <span className="tabular-nums">{unreadCount} Unread</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('post-class');
                openNewPostForm();
              }}
              className="px-4 py-2 rounded-xl text-white text-sm font-semibold whitespace-nowrap shrink-0 min-h-[40px] shadow-xs hover:opacity-95"
              style={heroGradient}
            >
              + New Assignment
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-7">
          {toast && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] font-medium text-emerald-900 flex items-center justify-between gap-3">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast(null)} className="text-sm font-semibold hover:underline">
                Dismiss
              </button>
            </div>
          )}
          {errorMsg && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {/* ==================== 1. TEACHER DASHBOARD ==================== */}
          {tab === 'dashboard' && (
            <div className="space-y-8">
              <div
                className="rounded-2xl p-6 sm:p-8 text-white flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6 shadow-md"
                style={heroGradient}
              >
                <div className="space-y-2">
                  <p className="text-sm font-semibold tracking-wide" style={{ color: palette.badgeText }}>
                    Welcome back, Ms. Hung
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                    Flipped Classroom Overview
                  </h1>
                  <p className="text-base text-white/90 max-w-2xl leading-relaxed">
                    Monitor pre-class readiness, collect speaking and writing work, and review AI-assisted feedback before releasing it to students.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('classes');
                      setShowClassForm(true);
                    }}
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl whitespace-nowrap min-h-[42px]"
                  >
                    Create a Class
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('students');
                      setShowAddStudent(true);
                    }}
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl whitespace-nowrap min-h-[42px]"
                  >
                    Add Students
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('pre-class')}
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl whitespace-nowrap min-h-[42px]"
                  >
                    Upload Materials
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('ai-feedback')}
                    className="px-5 py-2.5 text-sm font-semibold bg-white hover:bg-sky-50 rounded-xl whitespace-nowrap min-h-[42px] shadow-xs"
                    style={{ color: palette.primary }}
                  >
                    View AI Feedback
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Total Classes</p>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: palette.tintBg }}>
                      <FolderOpen className="w-4 h-4" style={{ color: palette.primary }} />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold tabular-nums" style={{ color: palette.primary }}>
                    {classes.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Total Students</p>
                    <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4 text-[#0284C7]" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-[#0284C7] tabular-nums">
                    {students.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Active Assignments</p>
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                      <ClipboardList className="w-4 h-4 text-indigo-600" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-indigo-700 tabular-nums">
                    {activeAssignments.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Pending Submissions</p>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-4 h-4 text-amber-600" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-amber-700 tabular-nums">
                    {pendingSubmissionCount}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Awaiting Feedback</p>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-emerald-700 tabular-nums">
                    {awaitingFeedbackSubs.length}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Recent Submissions */}
                <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      Recently Submitted Student Work
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('submissions')}
                      className="text-sm font-semibold hover:underline"
                      style={{ color: palette.secondary }}
                    >
                      Review All
                    </button>
                  </div>

                  {submissions.length === 0 ? (
                    <p className="text-base text-slate-600 py-6">No student submissions yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {submissions.slice(0, 5).map((sub) => {
                        const stu = students.find((s) => s.id === sub.studentUserId);
                        const assign = postClassAssignments.find((a) => a.id === sub.assignmentId);
                        const cls = classes.find((c) => c.id === sub.classId);
                        return (
                          <div
                            key={sub.id}
                            className="py-4 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <p className="text-base font-bold truncate" style={{ color: palette.primary }}>
                                {stu?.name || 'Student'} · {assign?.title || 'Assignment'}
                              </p>
                              <p className="text-sm text-slate-600 mt-0.5 capitalize">
                                {cls?.name} · {assign?.category} · {formatDateTime(sub.submittedAt || sub.updatedAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSubmissionId(sub.id);
                                setTab('submissions');
                              }}
                              className="px-4 py-2 text-sm font-semibold rounded-xl border whitespace-nowrap shrink-0 hover:opacity-90"
                              style={{
                                backgroundColor: palette.tintBg,
                                color: palette.primary,
                                borderColor: palette.tintBorder,
                              }}
                            >
                              {sub.aiReleasedToStudent ? 'View Review' : 'Review & AI'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Participation & Deadlines */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                    <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      Class Completion Overview
                    </h2>
                    <div className="space-y-4">
                      {classes.map((cls) => {
                        const clsStudents = enrollments.filter(
                          (e) => e.classId === cls.id && e.status === 'approved'
                        ).length;
                        const clsAssigns = activeAssignments.filter((a) => a.classId === cls.id).length;
                        const clsExpected = clsStudents * clsAssigns;
                        const clsDone = submissions.filter(
                          (s) => s.classId === cls.id && Boolean(s.submittedAt)
                        ).length;
                        const pct = clsExpected > 0 ? Math.min(100, Math.round((clsDone / clsExpected) * 100)) : 0;
                        return (
                          <div key={cls.id} className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold" style={{ color: palette.primary }}>
                                {cls.name} ({clsStudents} students)
                              </span>
                              <span className="font-mono-tabular font-bold" style={{ color: palette.secondary }}>
                                {pct}%
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-3 shadow-xs">
                    <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      Upcoming Deadlines
                    </h2>
                    <div className="divide-y divide-slate-100">
                      {[...preClassLessons, ...postClassAssignments]
                        .filter((x) => x.status === 'published')
                        .sort(
                          (a, b) =>
                            new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
                        )
                        .slice(0, 4)
                        .map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                            <span className="font-semibold truncate" style={{ color: palette.primary }}>
                              {item.title}
                            </span>
                            <span className="font-mono-tabular font-medium text-slate-600 shrink-0">
                              {formatDateShort(item.deadline)}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Activity Feed */}
              <LiveActivityFeed
                initialEvents={activityFeed}
                classes={classes}
                students={students}
                onNavigateToTarget={handleNavigateFromActivity}
                accentPrimary={palette.primary}
                accentSecondary={palette.secondary}
              />
            </div>
          )}

          {/* ==================== 2. MY CLASSES ==================== */}
          {tab === 'classes' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                    My Classes
                  </h2>
                  <p className="text-[15px] text-slate-600 mt-0.5">
                    Manage class groups, invitation codes, and student join requests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingClass(null);
                    setClsName('');
                    setClsDesc('');
                    setClsYear('2026–2027');
                    setClsLevel('B1 Intermediate');
                    setClsCode('');
                    setShowClassForm(true);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl inline-flex items-center gap-2 shadow-sm hover:opacity-95 min-h-[44px]"
                  style={heroGradient}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Class</span>
                </button>
              </div>

              {/* Pending Enrollment Approvals */}
              {enrollments.some((e) => e.status === 'pending') && (
                <div
                  className="border rounded-2xl p-5 space-y-3"
                  style={{ backgroundColor: palette.softSurface, borderColor: palette.tintBorder }}
                >
                  <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                    Pending Student Join Requests
                  </h3>
                  <div className="space-y-2.5">
                    {enrollments
                      .filter((e) => e.status === 'pending')
                      .map((enr) => {
                        const stu = students.find((s) => s.id === enr.studentUserId);
                        const cls = classes.find((c) => c.id === enr.classId);
                        return (
                          <div
                            key={enr.id}
                            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-base font-bold" style={{ color: palette.primary }}>
                                {stu?.name || 'Student'} ({stu?.studentId}) → {cls?.name}
                              </p>
                              <p className="text-sm text-slate-600">
                                Requested {formatDateTime(enr.joinedAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleEnrollmentDecision(enr.id, 'approve')}
                                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEnrollmentDecision(enr.id, 'reject')}
                                className="px-4 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {showClassForm && (
                <form
                  onSubmit={handleSaveClass}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs"
                >
                  <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                    {editingClass ? `Edit ${editingClass.name}` : 'Create a New Class'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Class Name</label>
                      <input
                        type="text"
                        required
                        value={clsName}
                        onChange={(e) => setClsName(e.target.value)}
                        placeholder="e.g. Class 10/3 or English Club"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Class Level</label>
                      <input
                        type="text"
                        value={clsLevel}
                        onChange={(e) => setClsLevel(e.target.value)}
                        placeholder="e.g. B1 Intermediate"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Academic Year</label>
                      <input
                        type="text"
                        value={clsYear}
                        onChange={(e) => setClsYear(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    {!editingClass && (
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                          Invitation Code (Leave blank to auto-generate)
                        </label>
                        <input
                          type="text"
                          value={clsCode}
                          onChange={(e) => setClsCode(e.target.value.toUpperCase())}
                          placeholder="e.g. HUNG12A"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono uppercase"
                        />
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Description</label>
                      <textarea
                        rows={2}
                        value={clsDesc}
                        onChange={(e) => setClsDesc(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowClassForm(false)}
                      className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-xs hover:opacity-95"
                      style={heroGradient}
                    >
                      {editingClass ? 'Save Changes' : 'Create Class'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {classes.map((cls) => {
                  const memberCount = enrollments.filter(
                    (e) => e.classId === cls.id && e.status === 'approved'
                  ).length;
                  return (
                    <div
                      key={cls.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col justify-between space-y-5 shadow-xs hover:shadow-md transition-shadow"
                    >
                      <div className="space-y-2">
                        <p className="text-sm font-semibold" style={{ color: palette.secondary }}>
                          {cls.academicYear} · {cls.level}
                        </p>
                        <h3 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                          {cls.name}
                        </h3>
                        <p className="text-[15px] text-slate-600 leading-relaxed">{cls.description}</p>
                      </div>

                      <div className="space-y-3 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-600 font-medium">Class Code</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono-tabular font-bold px-3 py-1 rounded-lg"
                              style={{ backgroundColor: palette.tintBg, color: palette.primary }}
                            >
                              {cls.classCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(cls.classCode);
                                setCopiedCode(cls.id);
                                window.setTimeout(() => setCopiedCode(null), 1500);
                              }}
                              title="Copy code"
                              className="p-1.5 text-slate-500 hover:text-slate-900"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerateCode(cls)}
                              title="Regenerate code"
                              className="p-1.5 text-slate-500 hover:text-[#0284C7]"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {copiedCode === cls.id && (
                          <p className="text-xs font-semibold text-emerald-700 text-right">Code copied</p>
                        )}

                        <div className="flex items-center justify-between text-sm text-slate-600">
                          <span className="tabular-nums font-semibold">{memberCount} enrolled students</span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingClass(cls);
                                setClsName(cls.name);
                                setClsDesc(cls.description);
                                setClsYear(cls.academicYear);
                                setClsLevel(cls.level);
                                setShowClassForm(true);
                              }}
                              className="font-semibold hover:underline"
                              style={{ color: palette.secondary }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(cls.id)}
                              className="font-semibold text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 3. STUDENTS ==================== */}
          {tab === 'students' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                    Students Roster
                  </h2>
                  <p className="text-[15px] text-slate-600 mt-0.5">
                    Add students manually, bulk-import CSV/Excel rosters, and inspect individual progress profiles.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportCsv((v) => !v);
                      setShowAddStudent(false);
                    }}
                    className="px-4 py-2.5 text-sm font-semibold bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 min-h-[42px]"
                    style={{ color: palette.primary }}
                  >
                    <Upload className="w-4 h-4" style={{ color: palette.secondary }} />
                    <span>Import CSV / Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingStudent(null);
                      setStuName('');
                      setStuId('');
                      setStuEmail('');
                      setStuPassword('');
                      setStuClassId(classes[0]?.id || '');
                      setShowAddStudent(true);
                      setShowImportCsv(false);
                    }}
                    className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl inline-flex items-center gap-2 shadow-sm hover:opacity-95 min-h-[42px]"
                    style={heroGradient}
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add Student</span>
                  </button>
                </div>
              </div>

              {/* Manual Add / Edit Student Form */}
              {showAddStudent && (
                <form
                  onSubmit={handleAddOrUpdateStudent}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs"
                >
                  <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                    {editingStudent ? `Edit ${editingStudent.name}` : 'Add New Student'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Full Name</label>
                      <input
                        type="text"
                        required
                        value={stuName}
                        onChange={(e) => setStuName(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Student ID</label>
                      <input
                        type="text"
                        required
                        value={stuId}
                        onChange={(e) => setStuId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
                      <input
                        type="email"
                        required
                        value={stuEmail}
                        onChange={(e) => setStuEmail(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Assign Class</label>
                      <select
                        value={stuClassId}
                        onChange={(e) => setStuClassId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        {editingStudent ? 'Reset Password (optional)' : 'Initial Password (optional)'}
                      </label>
                      <input
                        type="password"
                        value={stuPassword}
                        onChange={(e) => setStuPassword(e.target.value)}
                        placeholder="Leave blank for student self-activation"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowAddStudent(false)}
                      className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-xs hover:opacity-95"
                      style={heroGradient}
                    >
                      {editingStudent ? 'Save Student' : 'Add Student'}
                    </button>
                  </div>
                </form>
              )}

              {/* CSV / Excel Paste Importer */}
              {showImportCsv && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                        Bulk Import Student List (CSV or Excel Copy-Paste)
                      </h3>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Columns: Full Name, Student ID, Email (comma or tab separated).
                      </p>
                    </div>
                    <label
                      className="px-4 py-2.5 text-sm font-semibold rounded-xl border cursor-pointer hover:opacity-90"
                      style={{
                        backgroundColor: palette.tintBg,
                        color: palette.primary,
                        borderColor: palette.tintBorder,
                      }}
                    >
                      Upload .CSV File
                      <input
                        type="file"
                        accept=".csv,.txt"
                        onChange={handleCsvFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Target Class</label>
                      <select
                        value={csvClassId}
                        onChange={(e) => setCsvClassId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Paste Rows from Excel or CSV
                      </label>
                      <textarea
                        rows={4}
                        value={csvRawText}
                        onChange={(e) => {
                          setCsvRawText(e.target.value);
                          setParsedCsvRows(parseStudentCsv(e.target.value));
                        }}
                        placeholder="Nguyen Hoang Nam, HS10320, nam.nguyen@student.edu&#10;Tran Thu Ha, HS10321, ha.tran@student.edu"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                      />
                    </div>
                  </div>

                  {parsedCsvRows.length > 0 && (
                    <div className="flex items-center justify-between bg-sky-50/70 border border-sky-200 rounded-xl p-4">
                      <span className="text-sm font-bold tabular-nums" style={{ color: palette.primary }}>
                        Ready to import {parsedCsvRows.length} student(s)
                      </span>
                      <button
                        type="button"
                        onClick={handleImportCsvSubmit}
                        className="px-5 py-2 text-sm font-semibold text-white rounded-xl"
                        style={{ backgroundColor: palette.secondary }}
                      >
                        Confirm Import
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Filter Bar */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 shadow-xs">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search by student name, ID, or email..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-base"
                  />
                </div>
                <select
                  value={studentClassFilter}
                  onChange={(e) => setStudentClassFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-base bg-white"
                >
                  <option value="all">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Roster Table & Profile Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div
                  className={`${
                    selectedStudentProfile ? 'lg:col-span-7' : 'lg:col-span-12'
                  } bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs`}
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-3.5 px-5 font-semibold">Student</th>
                          <th className="py-3.5 px-5 font-semibold">ID</th>
                          <th className="py-3.5 px-5 font-semibold">Class</th>
                          <th className="py-3.5 px-5 font-semibold text-right">Completion</th>
                          <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStudents.map((stu) => {
                          const stats = getStudentStats(stu.id);
                          const clsNames = stats.stuEnr
                            .map((e) => classes.find((c) => c.id === e.classId)?.name)
                            .filter(Boolean)
                            .join(', ');
                          return (
                            <tr key={stu.id} className="hover:bg-sky-50/40 transition-colors">
                              <td className="py-3.5 px-5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentProfile(stu)}
                                  className="text-left text-base font-bold hover:underline"
                                  style={{ color: palette.primary }}
                                >
                                  {stu.name}
                                </button>
                                <p className="text-xs text-slate-500 mt-0.5">{stu.email}</p>
                              </td>
                              <td className="py-3.5 px-5 font-mono-tabular text-slate-600">
                                {stu.studentId}
                              </td>
                              <td className="py-3.5 px-5 text-slate-700">{clsNames || 'Unassigned'}</td>
                              <td className="py-3.5 px-5 text-right font-mono-tabular font-bold" style={{ color: palette.secondary }}>
                                {stats.rate}%
                              </td>
                              <td className="py-3.5 px-5 text-right space-x-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentProfile(stu)}
                                  className="font-semibold hover:underline"
                                  style={{ color: palette.secondary }}
                                >
                                  Profile
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingStudent(stu);
                                    setStuName(stu.name);
                                    setStuId(stu.studentId || '');
                                    setStuEmail(stu.email);
                                    setStuClassId(stats.stuEnr[0]?.classId || classes[0]?.id || '');
                                    setStuPassword('');
                                    setShowAddStudent(true);
                                  }}
                                  className="text-slate-600 font-semibold hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStudent(stu.id)}
                                  className="text-red-600 font-semibold hover:underline"
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedStudentProfile && (
                  <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5 shadow-xs">
                    <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <p className="text-sm font-mono-tabular text-slate-600">
                          {selectedStudentProfile.studentId} · {selectedStudentProfile.email}
                        </p>
                        <h3 className="font-display text-xl font-bold mt-0.5" style={{ color: palette.primary }}>
                          {selectedStudentProfile.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedStudentProfile(null)}
                        className="p-1.5 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {(() => {
                      const stats = getStudentStats(selectedStudentProfile.id);
                      return (
                        <>
                          <div className="grid grid-cols-3 gap-3 text-center">
                            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                              <p className="text-xs font-semibold text-slate-600">Completion</p>
                              <p className="font-display text-xl font-bold tabular-nums mt-0.5" style={{ color: palette.primary }}>
                                {stats.rate}%
                              </p>
                            </div>
                            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                              <p className="text-xs font-semibold text-slate-600">Pre-Class</p>
                              <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                                {stats.preDone}
                              </p>
                            </div>
                            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                              <p className="text-xs font-semibold text-slate-600">Submitted</p>
                              <p className="font-display text-xl font-bold text-indigo-700 tabular-nums mt-0.5">
                                {stats.completedCount}/{stats.assignedCount}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <h4 className="text-sm font-bold text-slate-700">
                              Submission &amp; AI Feedback History
                            </h4>
                            {stats.stuSubs.length === 0 ? (
                              <p className="text-sm text-slate-500">No submissions recorded yet.</p>
                            ) : (
                              <div className="space-y-2.5">
                                {stats.stuSubs.map((sub) => {
                                  const assign = postClassAssignments.find(
                                    (a) => a.id === sub.assignmentId
                                  );
                                  return (
                                    <div
                                      key={sub.id}
                                      className="p-3.5 rounded-xl border border-slate-200 text-sm flex items-center justify-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-bold truncate" style={{ color: palette.primary }}>
                                          {assign?.title || 'Assignment'}
                                        </p>
                                        <p className="text-slate-600 text-xs mt-0.5 capitalize">
                                          Status: {sub.status.replace('_', ' ')} ·{' '}
                                          {sub.teacherScore !== undefined
                                            ? `Score ${sub.teacherScore}/${sub.maxScore}`
                                            : 'Ungraded'}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveSubmissionId(sub.id);
                                          setTab('submissions');
                                        }}
                                        className="px-3.5 py-1.5 text-sm font-semibold rounded-lg border shrink-0"
                                        style={{
                                          backgroundColor: palette.tintBg,
                                          color: palette.primary,
                                          borderColor: palette.tintBorder,
                                        }}
                                      >
                                        Open
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. PRE-CLASS MATERIALS ==================== */}
          {tab === 'pre-class' && (
            <PreClassModule
              isTeacher={true}
              classes={classes}
              enrollments={enrollments}
              students={students}
              lessons={preClassLessons}
              progressList={preClassProgress}
              externalLinks={externalLinks}
              currentUserId={user.id}
              onRefresh={onRefresh}
              subheading={siteDesign.preClassSubheading}
            />
          )}

          {/* ==================== 5. POST-CLASS ASSIGNMENTS ==================== */}
          {tab === 'post-class' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold uppercase tracking-wider" style={{ color: palette.secondary }}>
                    {siteDesign.postClassSubheading}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1" style={{ color: palette.primary }}>
                    Post-Class Assignments
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={openNewPostForm}
                  className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl inline-flex items-center gap-2 shadow-sm hover:opacity-95 min-h-[44px]"
                  style={heroGradient}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Post-Class Activity</span>
                </button>
              </div>

              {showPostForm && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      {editingPostId ? 'Edit Post-Class Assignment' : 'New Post-Class Assignment'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPostForm(false)}
                      className="text-sm font-semibold text-slate-600 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Title</label>
                      <input
                        type="text"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        placeholder="e.g. Speaking Task: My Community Hero"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Category</label>
                      <select
                        value={postCategory}
                        onChange={(e) => setPostCategory(e.target.value as AssignmentCategory)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        <option value="speaking">Speaking</option>
                        <option value="writing">Writing</option>
                        <option value="reading">Reading</option>
                        <option value="listening">Listening</option>
                        <option value="vocabulary">Vocabulary</option>
                        <option value="grammar">Grammar</option>
                        <option value="project">Project-Based Learning</option>
                        <option value="presentation">Presentation</option>
                        <option value="multimedia">Multimedia Assignment</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Target Class</label>
                      <select
                        value={postClassId}
                        onChange={(e) => setPostClassId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Deadline</label>
                      <input
                        type="date"
                        value={postDeadline}
                        onChange={(e) => setPostDeadline(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Assign To
                      </label>
                      <select
                        value={postTargetMode}
                        onChange={(e) => setPostTargetMode(e.target.value as 'all' | 'selected')}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        <option value="all">All Students in Class</option>
                        <option value="selected">Selected Students</option>
                      </select>
                    </div>

                    {postTargetMode === 'selected' && (
                      <div className="md:col-span-3 p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap gap-4">
                        {enrollments
                          .filter((e) => e.classId === postClassId && e.status === 'approved')
                          .map((e) => {
                            const s = students.find((u) => u.id === e.studentUserId);
                            if (!s) return null;
                            const checked = postTargetIds.includes(s.id);
                            return (
                              <label key={s.id} className="inline-flex items-center gap-2 text-sm font-medium">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setPostTargetIds((prev) =>
                                      checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                                    )
                                  }
                                />
                                <span>{s.name}</span>
                              </label>
                            );
                          })}
                      </div>
                    )}

                    <div className="md:col-span-3">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Instructions</label>
                      <textarea
                        rows={3}
                        value={postInstructions}
                        onChange={(e) => setPostInstructions(e.target.value)}
                        placeholder="Clear prompt, speaking/writing expectations, and tips..."
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Submission Requirements
                      </label>
                      <input
                        type="text"
                        value={postRequirements}
                        onChange={(e) => setPostRequirements(e.target.value)}
                        placeholder="e.g. 60-90s audio recording OR 200-word essay"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                      />
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="flex flex-wrap gap-6 text-sm font-medium text-slate-700">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={postAiEnabled}
                        onChange={(e) => setPostAiEnabled(e.target.checked)}
                      />
                      <span>Enable AI Learning Assistant feedback (teacher reviews before release)</span>
                    </label>
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={postAllowResubmit}
                        onChange={(e) => setPostAllowResubmit(e.target.checked)}
                      />
                      <span>Allow students to replace submissions before deadline</span>
                    </label>
                  </div>

                  {/* Supplementary Files */}
                  <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-base font-bold" style={{ color: palette.primary }}>
                        Supplementary Materials
                      </h4>
                      <label
                        className="px-4 py-2 text-sm font-semibold rounded-xl border cursor-pointer hover:opacity-90"
                        style={{
                          backgroundColor: palette.tintBg,
                          color: palette.primary,
                          borderColor: palette.tintBorder,
                        }}
                      >
                        {uploadingSup ? 'Uploading...' : '+ Upload Material'}
                        <input
                          type="file"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setUploadingSup(true);
                            try {
                              const uploaded = await uploadFile(f, f.name);
                              setPostSupFiles((p) => [...p, uploaded]);
                            } finally {
                              setUploadingSup(false);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    </div>
                    {postSupFiles.map((m) => (
                      <MaterialPreviewCard
                        key={m.id}
                        item={m}
                        onRemove={() => setPostSupFiles((p) => p.filter((x) => x.id !== m.id))}
                      />
                    ))}
                  </div>

                  {/* Inline External Links */}
                  <InlineLinkInserter
                    libraryLinks={externalLinks.filter((l) => l.inLibrary)}
                    selectedLibraryIds={postLibraryLinkIds}
                    onToggleLibraryLink={(id) =>
                      setPostLibraryLinkIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                      )
                    }
                    pendingNewLinks={postNewLinks}
                    onAddNewLink={(lnk) => setPostNewLinks((prev) => [...prev, lnk])}
                    onRemoveNewLink={(idx) =>
                      setPostNewLinks((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />

                  {/* Rubric Builder & Linked AI Rubric Template */}
                  <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold" style={{ color: palette.primary }}>
                          Assessment Rubric &amp; AI Rubric Template
                        </h4>
                        <p className="text-sm text-slate-600 mt-0.5">
                          Link a rubric from AI Rubric Builder to automatically align Gemini scoring &amp; qualitative level descriptors.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPostRubric((prev) => [
                            ...prev,
                            {
                              id: `rub_${Date.now()}`,
                              criterion: 'New Criterion',
                              maxPoints: 20,
                              description: 'Describe expectation',
                            },
                          ])
                        }
                        className="text-sm font-semibold hover:underline"
                        style={{ color: palette.secondary }}
                      >
                        + Add Criterion
                      </button>
                    </div>

                    {rubricTemplates.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                        <label className="text-sm font-semibold text-slate-700 shrink-0">
                          Linked AI Rubric:
                        </label>
                        <select
                          value={postRubricTemplateId}
                          onChange={(e) => {
                            const tplId = e.target.value;
                            setPostRubricTemplateId(tplId);
                            const tpl = rubricTemplates.find((r) => r.id === tplId);
                            if (tpl) {
                              setPostRubric(
                                tpl.criteria.map((c, idx) => ({
                                  id: `rub_${tpl.id}_${idx}`,
                                  criterion: c.name,
                                  maxPoints: c.weightPercent,
                                  description: c.description,
                                }))
                              );
                            }
                          }}
                          className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                        >
                          <option value="">Custom inline criteria (no linked template)</option>
                          {rubricTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.title} ({tpl.criteria.length} criteria)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="space-y-2.5">
                      {postRubric.map((r, idx) => (
                        <div key={r.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                          <input
                            type="text"
                            value={r.criterion}
                            onChange={(e) => {
                              const next = [...postRubric];
                              next[idx] = { ...r, criterion: e.target.value };
                              setPostRubric(next);
                            }}
                            className="sm:col-span-4 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                          />
                          <input
                            type="text"
                            value={r.description}
                            onChange={(e) => {
                              const next = [...postRubric];
                              next[idx] = { ...r, description: e.target.value };
                              setPostRubric(next);
                            }}
                            className="sm:col-span-5 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                          />
                          <input
                            type="number"
                            value={r.maxPoints}
                            onChange={(e) => {
                              const next = [...postRubric];
                              next[idx] = { ...r, maxPoints: Number(e.target.value) };
                              setPostRubric(next);
                            }}
                            className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                          />
                          <button
                            type="button"
                            onClick={() => setPostRubric((prev) => prev.filter((x) => x.id !== r.id))}
                            className="sm:col-span-1 text-slate-400 hover:text-red-600 justify-self-center p-1.5"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => handleSavePostAssignment('draft')}
                      className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSavePostAssignment('published')}
                      className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl shadow-xs hover:opacity-95"
                      style={heroGradient}
                    >
                      Publish Assignment
                    </button>
                  </div>
                </div>
              )}

              {/* Assignment Cards */}
              <div className="space-y-4">
                {postClassAssignments.map((a) => {
                  const cls = classes.find((c) => c.id === a.classId);
                  const expected =
                    a.targetStudentIds === 'all'
                      ? enrollments.filter((e) => e.classId === a.classId && e.status === 'approved').length
                      : a.targetStudentIds.length;
                  const subsForAssign = submissions.filter((s) => s.assignmentId === a.id);
                  const turnedIn = subsForAssign.filter((s) => Boolean(s.submittedAt)).length;
                  const reviewed = subsForAssign.filter((s) => s.status === 'reviewed').length;
                  const linksForAssign = externalLinks.filter((l) => a.externalLinkIds.includes(l.id));

                  return (
                    <div
                      key={a.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs hover:shadow-md transition-shadow"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-slate-600 capitalize">
                            {cls?.name} · {a.category} · Assigned {formatDateShort(a.createdAt)} · Due{' '}
                            {formatDateShort(a.deadline)} · AI Feedback:{' '}
                            {a.aiEnabled ? 'Enabled' : 'Disabled'}
                          </p>
                          <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                            {a.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSubFilterClass(a.classId);
                              setTab('submissions');
                            }}
                            className="px-4 py-2 text-sm font-semibold rounded-xl border hover:opacity-90"
                            style={{
                              backgroundColor: palette.tintBg,
                              color: palette.primary,
                              borderColor: palette.tintBorder,
                            }}
                          >
                            View Submissions
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPostForm(a)}
                            className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePost(a.id)}
                            className="px-4 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <p className="text-[15px] text-slate-700 leading-relaxed">{a.instructions}</p>

                      {linksForAssign.length > 0 && (
                        <div className="space-y-2">
                          {linksForAssign.map((lnk) => (
                            <ExternalLinkCard key={lnk.id} link={lnk} />
                          ))}
                        </div>
                      )}

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-6 text-sm text-slate-600 tabular-nums">
                        <span className="font-semibold">Submitted: {turnedIn}</span>
                        <span>Pending: {Math.max(0, expected - turnedIn)}</span>
                        <span className="font-semibold text-emerald-700">Reviewed: {reviewed}</span>
                        {a.requirements && <span>Requirements: {a.requirements}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 6 & 7. STUDENT SUBMISSIONS & AI FEEDBACK ==================== */}
          {(tab === 'submissions' || tab === 'ai-feedback') && (
            <div className="space-y-6">
              {activeSubmission && activeSubAssignment ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => setActiveSubmissionId(null)}
                        className="text-sm font-semibold hover:underline mb-1"
                        style={{ color: palette.secondary }}
                      >
                        ← Back to {tab === 'ai-feedback' ? 'AI Learning Assistant' : 'Submissions'}
                      </button>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                        {students.find((s) => s.id === activeSubmission.studentUserId)?.name} —{' '}
                        {activeSubAssignment.title}
                      </h2>
                      <p className="text-sm text-slate-600 mt-0.5 capitalize">
                        {classes.find((c) => c.id === activeSubmission.classId)?.name} ·{' '}
                        {activeSubAssignment.category} · Submitted{' '}
                        {formatDateTime(activeSubmission.submittedAt || activeSubmission.updatedAt)} ·
                        Status: {activeSubmission.status.replace('_', ' ')}
                      </p>
                    </div>
                  </div>

                  {/* Student Submitted Artifacts */}
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                        Student Work &amp; Attachments
                      </h3>
                      {activeSubmission.wordCount ? (
                        <span className="text-sm font-mono-tabular font-semibold text-slate-600">
                          {activeSubmission.wordCount} words
                        </span>
                      ) : null}
                    </div>

                    {activeSubmission.textContent && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-base text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {activeSubmission.textContent}
                      </div>
                    )}

                    {activeSubmission.transcript && (
                      <div className="space-y-1.5">
                        <p className="text-sm font-semibold text-slate-600">
                          Student Notes / Transcript
                        </p>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-base text-slate-800 leading-relaxed whitespace-pre-wrap">
                          {activeSubmission.transcript}
                        </div>
                      </div>
                    )}

                    {activeSubmission.mediaFiles.map((mf) => (
                      <MaterialPreviewCard key={mf.id} item={mf} />
                    ))}

                    {activeSubmission.versions.length > 1 && (
                      <p className="text-sm text-slate-600">
                        Revision history: {activeSubmission.versions.length} versions submitted.
                      </p>
                    )}
                  </div>

                  <AIFeedbackView
                    submission={activeSubmission}
                    assignment={activeSubAssignment}
                    isTeacher={true}
                    onUpdated={onRefresh}
                  />
                </div>
              ) : (
                <>
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                      {tab === 'ai-feedback' ? 'AI Learning Assistant' : 'Student Submissions'}
                    </h2>
                    <p className="text-[15px] text-slate-600 mt-0.5">
                      {tab === 'ai-feedback'
                        ? 'Generate Gemini speaking & writing insights, review or edit comments, and approve feedback before students see it.'
                        : 'Filter student work by class, activity type, submission status, and feedback state.'}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-xs">
                    <select
                      value={subFilterClass}
                      onChange={(e) => setSubFilterClass(e.target.value)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-base bg-white"
                    >
                      <option value="all">All Classes</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={subFilterCategory}
                      onChange={(e) => setSubFilterCategory(e.target.value)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-base bg-white"
                    >
                      <option value="all">All Types</option>
                      <option value="speaking">Speaking</option>
                      <option value="writing">Writing</option>
                      <option value="reading">Reading</option>
                      <option value="listening">Listening</option>
                      <option value="vocabulary">Vocabulary</option>
                      <option value="grammar">Grammar</option>
                    </select>
                    <select
                      value={subFilterStatus}
                      onChange={(e) => setSubFilterStatus(e.target.value)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-base bg-white"
                    >
                      <option value="all">All Statuses</option>
                      <option value="submitted">Submitted</option>
                      <option value="late">Late</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="revision_requested">Revision Requested</option>
                      <option value="in_progress">In Progress</option>
                    </select>
                    <select
                      value={subFilterFeedback}
                      onChange={(e) => setSubFilterFeedback(e.target.value)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-base bg-white"
                    >
                      <option value="all">All Feedback States</option>
                      <option value="pending">Awaiting Release</option>
                      <option value="released">Released to Student</option>
                    </select>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-3.5 px-5 font-semibold">Student</th>
                            <th className="py-3.5 px-5 font-semibold">Assignment</th>
                            <th className="py-3.5 px-5 font-semibold">Class</th>
                            <th className="py-3.5 px-5 font-semibold">Status</th>
                            <th className="py-3.5 px-5 font-semibold">AI Feedback</th>
                            <th className="py-3.5 px-5 font-semibold text-right">Score</th>
                            <th className="py-3.5 px-5 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredSubmissions.map((sub) => {
                            const stu = students.find((s) => s.id === sub.studentUserId);
                            const assign = postClassAssignments.find(
                              (a) => a.id === sub.assignmentId
                            );
                            const cls = classes.find((c) => c.id === sub.classId);
                            return (
                              <tr key={sub.id} className="hover:bg-sky-50/40 transition-colors">
                                <td className="py-3.5 px-5 font-bold" style={{ color: palette.primary }}>
                                  {stu?.name || 'Student'}
                                </td>
                                <td className="py-3.5 px-5 text-slate-800 font-medium">
                                  {assign?.title || 'Assignment'}
                                  <span className="block text-xs text-slate-500 capitalize">
                                    {assign?.category}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5 text-slate-600">{cls?.name}</td>
                                <td className="py-3.5 px-5 capitalize text-slate-700">
                                  {sub.status.replace('_', ' ')}
                                </td>
                                <td className="py-3.5 px-5">
                                  {sub.aiReleasedToStudent ? (
                                    <span className="text-emerald-700 font-semibold">Released</span>
                                  ) : sub.aiFeedbackDraft ? (
                                    <span className="font-semibold" style={{ color: palette.secondary }}>
                                      Draft Ready
                                    </span>
                                  ) : (
                                    <span className="text-slate-500">Not Run</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-5 text-right font-mono-tabular font-semibold">
                                  {sub.teacherScore !== undefined
                                    ? `${sub.teacherScore}/${sub.maxScore}`
                                    : '—'}
                                </td>
                                <td className="py-3.5 px-5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setActiveSubmissionId(sub.id)}
                                    className="px-4 py-2 text-sm font-semibold text-white rounded-xl hover:opacity-95"
                                    style={{ backgroundColor: palette.primary }}
                                  >
                                    Review
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ==================== AI RUBRIC BUILDER ==================== */}
          {tab === 'rubrics' && (
            <RubricBuilder
              rubrics={rubricTemplates}
              onRefresh={onRefresh}
              accentPrimary={palette.primary}
              accentSecondary={palette.secondary}
            />
          )}

          {/* ==================== 8. LEARNING RESOURCES ==================== */}
          {tab === 'resources' && (
            <LearningResourcesManager
              links={externalLinks}
              classes={classes}
              onRefresh={onRefresh}
            />
          )}

          {/* ==================== SITE DESIGN CUSTOMIZER ==================== */}
          {tab === 'design' && (
            <DesignCustomizer design={siteDesign} onUpdated={onRefresh} />
          )}

          {/* ==================== 9. PROGRESS & ANALYTICS ==================== */}
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                  Progress &amp; Analytics
                </h2>
                <p className="text-[15px] text-slate-600 mt-0.5">
                  Track pre-class preparation, post-class assignment completion, and average language scores.
                </p>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-200">
                  <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                    Student Learning Performance Table
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3.5 px-5 font-semibold">Student</th>
                        <th className="py-3.5 px-5 font-semibold">Student ID</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Pre-Class Done</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Assignments Completed</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Completion Rate</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Avg Teacher Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((stu) => {
                        const stats = getStudentStats(stu.id);
                        const scored = stats.stuSubs.filter((s) => s.teacherScore !== undefined);
                        const avgScore = scored.length
                          ? Math.round(
                              scored.reduce((acc, s) => acc + (s.teacherScore || 0), 0) /
                                scored.length
                            )
                          : null;
                        return (
                          <tr key={stu.id} className="hover:bg-sky-50/40 transition-colors">
                            <td className="py-3.5 px-5 font-bold" style={{ color: palette.primary }}>
                              {stu.name}
                            </td>
                            <td className="py-3.5 px-5 font-mono-tabular text-slate-600">
                              {stu.studentId}
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular">{stats.preDone}</td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular">
                              {stats.completedCount}/{stats.assignedCount}
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular font-bold" style={{ color: palette.secondary }}>
                              {stats.rate}%
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular font-semibold">
                              {avgScore !== null ? `${avgScore}/100` : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 10. NOTIFICATIONS ==================== */}
          {tab === 'notifications' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                  Notifications
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/notifications/mark-read', { method: 'POST', body: '{}' });
                    await onRefresh();
                  }}
                  className="px-4 py-2 text-sm font-semibold bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
                  style={{ color: palette.primary }}
                >
                  Mark All Read
                </button>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-2xl divide-y divide-slate-100 shadow-xs overflow-hidden">
                {notifications.length === 0 ? (
                  <p className="p-8 text-center text-base text-slate-500">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-5 flex items-start justify-between gap-4 ${
                        n.read ? 'bg-white' : 'bg-sky-50/70'
                      }`}
                    >
                      <div>
                        <p className="text-base font-bold" style={{ color: palette.primary }}>
                          {n.title}
                        </p>
                        <p className="text-[15px] text-slate-700 mt-0.5 leading-relaxed">{n.message}</p>
                        <p className="text-xs text-slate-500 mt-1.5">
                          {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch('/api/notifications/mark-read', {
                              method: 'POST',
                              body: JSON.stringify({ id: n.id }),
                            });
                            await onRefresh();
                          }}
                          className="text-sm font-semibold hover:underline whitespace-nowrap"
                          style={{ color: palette.secondary }}
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ==================== 11. SETTINGS ==================== */}
          {tab === 'settings' && (
            <div className="max-w-xl bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs">
              <h2 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                Teacher Settings
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/profile', {
                    method: 'PUT',
                    body: JSON.stringify({
                      name: profileName,
                      email: profileEmail,
                      newPassword: profileNewPass || undefined,
                    }),
                  });
                  setProfileNewPass('');
                  await onRefresh();
                  notifyUser('Teacher profile updated.');
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Display Name</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Update Password (leave blank to keep current)
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={profileNewPass}
                    onChange={(e) => setProfileNewPass(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 text-base font-semibold text-white rounded-xl shadow-sm hover:opacity-95"
                  style={heroGradient}
                >
                  Save Settings
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
