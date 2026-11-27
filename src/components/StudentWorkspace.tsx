import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiFetch, formatDateShort, formatDateTime } from '../lib/api';
import {
  getAccentPalette,
  getHeroGradientStyle,
  getWallpaperImageOverlayStyle,
  getWallpaperWrapperStyle,
} from '../lib/theme';
import { PostClassAssignment, WorkspaceSnapshot } from '../types';
import { BrandLogo } from './BrandLogo';
import { PreClassModule } from './PreClassModule';
import { StudentSubmissionStudio } from './StudentSubmissionStudio';
import { AIFeedbackView } from './AIFeedbackView';

export type StudentTab =
  | 'dashboard'
  | 'classes'
  | 'pre-class'
  | 'post-class'
  | 'submissions'
  | 'ai-feedback'
  | 'progress'
  | 'notifications'
  | 'profile';

interface StudentWorkspaceProps {
  snapshot: WorkspaceSnapshot;
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
}

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  snapshot,
  onRefresh,
  onSignOut,
}) => {
  const [tab, setTab] = useState<StudentTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState<PostClassAssignment | null>(null);

  // Join Class state
  const [joinCode, setJoinCode] = useState('');
  const [joinMsg, setJoinMsg] = useState<string | null>(null);
  const [joinErr, setJoinErr] = useState<string | null>(null);

  // Profile state
  const [profileName, setProfileName] = useState(snapshot.user.name);
  const [profileEmail, setProfileEmail] = useState(snapshot.user.email);
  const [newPass, setNewPass] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const {
    user,
    classes,
    enrollments,
    preClassLessons,
    preClassProgress,
    postClassAssignments,
    submissions,
    externalLinks,
    notifications,
    siteDesign,
  } = snapshot;

  const palette = getAccentPalette(siteDesign);
  const heroGradient = getHeroGradientStyle(palette);
  const wallpaperStyle = getWallpaperWrapperStyle(siteDesign);
  const wallpaperOverlayStyle = getWallpaperImageOverlayStyle(siteDesign);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Progress calculations
  const preCompletedCount = preClassLessons.filter((l) =>
    preClassProgress.some((p) => p.lessonId === l.id && p.completed)
  ).length;
  const preRate = preClassLessons.length
    ? Math.round((preCompletedCount / preClassLessons.length) * 100)
    : 0;

  const postSubmittedCount = postClassAssignments.filter((a) =>
    submissions.some((s) => s.assignmentId === a.id && Boolean(s.submittedAt))
  ).length;
  const postRate = postClassAssignments.length
    ? Math.round((postSubmittedCount / postClassAssignments.length) * 100)
    : 0;

  const overallRate =
    preClassLessons.length + postClassAssignments.length > 0
      ? Math.round(
          ((preCompletedCount + postSubmittedCount) /
            (preClassLessons.length + postClassAssignments.length)) *
            100
        )
      : 0;

  const pendingPostAssignments = useMemo(
    () =>
      postClassAssignments.filter((a) => {
        const sub = submissions.find((s) => s.assignmentId === a.id);
        return !sub?.submittedAt || sub.status === 'revision_requested';
      }),
    [postClassAssignments, submissions]
  );

  const releasedFeedbackSubs = useMemo(
    () =>
      submissions.filter(
        (s) => s.aiReleasedToStudent || Boolean(s.teacherComments)
      ),
    [submissions]
  );

  const speakingTrends = useMemo(() => {
    return submissions
      .filter((s) => {
        const a = postClassAssignments.find((x) => x.id === s.assignmentId);
        return (
          (a?.category === 'speaking' || a?.category === 'presentation') &&
          (s.teacherScore !== undefined || s.aiFeedbackReleased)
        );
      })
      .map((s) => ({
        title: postClassAssignments.find((x) => x.id === s.assignmentId)?.title || 'Speaking',
        score:
          s.teacherScore ?? s.aiFeedbackReleased?.suggestedScores.overallSuggested ?? 0,
        date: formatDateShort(s.reviewedAt || s.submittedAt),
      }));
  }, [submissions, postClassAssignments]);

  const writingTrends = useMemo(() => {
    return submissions
      .filter((s) => {
        const a = postClassAssignments.find((x) => x.id === s.assignmentId);
        return (
          a?.category === 'writing' &&
          (s.teacherScore !== undefined || s.aiFeedbackReleased)
        );
      })
      .map((s) => ({
        title: postClassAssignments.find((x) => x.id === s.assignmentId)?.title || 'Writing',
        score:
          s.teacherScore ?? s.aiFeedbackReleased?.suggestedScores.overallSuggested ?? 0,
        date: formatDateShort(s.reviewedAt || s.submittedAt),
      }));
  }, [submissions, postClassAssignments]);

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    setJoinErr(null);
    try {
      const res = await apiFetch<{ className: string }>('/api/classes/join', {
        method: 'POST',
        body: JSON.stringify({ classCode: joinCode }),
      });
      setJoinCode('');
      await onRefresh();
      setJoinMsg(
        `Request sent to join ${res.className}. Once Ms. Hung approves your request, lessons will appear automatically.`
      );
    } catch (err: any) {
      setJoinErr(err.message);
    }
  };

  const navItems: Array<{ id: StudentTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'dashboard', label: 'My Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'classes', label: 'My Classes', icon: <FolderOpen className="w-5 h-5" /> },
    { id: 'pre-class', label: 'Pre-Class Learning', icon: <BookOpen className="w-5 h-5" /> },
    {
      id: 'post-class',
      label: 'Post-Class Practice',
      icon: <ClipboardList className="w-5 h-5" />,
      badge: pendingPostAssignments.length || undefined,
    },
    { id: 'submissions', label: 'My Submissions', icon: <FileCheck2 className="w-5 h-5" /> },
    {
      id: 'ai-feedback',
      label: 'AI Feedback',
      icon: <Sparkles className="w-5 h-5" />,
      badge: releasedFeedbackSubs.length || undefined,
    },
    { id: 'progress', label: 'My Progress', icon: <BarChart3 className="w-5 h-5" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-5 h-5" />,
      badge: unreadCount || undefined,
    },
    { id: 'profile', label: 'My Profile', icon: <UserIcon className="w-5 h-5" /> },
  ];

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
                setActiveAssignment(null);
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
          <div>
            <p className="text-sm font-bold truncate" style={{ color: palette.primary }}>
              {user.name}
            </p>
            <p className="text-sm font-mono-tabular text-slate-600 truncate">
              {user.studentId || user.username}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2.5 px-4 text-sm font-semibold text-slate-700 hover:text-slate-950 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl inline-flex items-center justify-center gap-2"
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
                    setActiveAssignment(null);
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

      {/* Main Viewport */}
      <div className="relative z-10 flex-1 lg:pl-72 flex flex-col min-w-0">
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
            <p className="text-sm font-medium text-slate-600 truncate">
              Student Portal /{' '}
              <span className="font-bold" style={{ color: palette.primary }}>
                {navItems.find((n) => n.id === tab)?.label}
              </span>
            </p>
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
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-7">
          {/* ==================== 1. STUDENT DASHBOARD ==================== */}
          {tab === 'dashboard' && (
            <div className="space-y-8">
              <div
                className="rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md"
                style={heroGradient}
              >
                <div className="space-y-2">
                  <p className="text-sm font-semibold tracking-wide" style={{ color: palette.badgeText }}>
                    Welcome back, {user.name}
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-balance">
                    Your English Learning Hub
                  </h1>
                  <p className="text-base text-white/90 max-w-2xl leading-relaxed">
                    Complete pre-class warm-ups before arriving, then practice speaking and writing after class.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab('pre-class')}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl whitespace-nowrap min-h-[42px]"
                  >
                    Pre-Class Study
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('post-class')}
                    className="px-5 py-2.5 text-sm font-semibold bg-white hover:bg-sky-50 rounded-xl whitespace-nowrap min-h-[42px] shadow-xs"
                    style={{ color: palette.primary }}
                  >
                    Post-Class Practice
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">My Classes</p>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: palette.tintBg }}>
                      <FolderOpen className="w-4 h-4" style={{ color: palette.primary }} />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold tabular-nums" style={{ color: palette.primary }}>
                    {classes.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Pre-Class Readiness</p>
                    <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center">
                      <BookOpen className="w-4 h-4 text-[#0284C7]" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-[#0284C7] tabular-nums">
                    {preRate}%
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Pending Tasks</p>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                      <ClipboardList className="w-4 h-4 text-amber-600" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-amber-700 tabular-nums">
                    {pendingPostAssignments.length}
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-2 shadow-xs hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-600">Released Feedback</p>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                      <Award className="w-4 h-4 text-emerald-600" />
                    </div>
                  </div>
                  <p className="font-display text-3xl sm:text-4xl font-bold text-emerald-700 tabular-nums">
                    {releasedFeedbackSubs.length}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Upcoming & Pending Assignments */}
                <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      Pre-Class &amp; Post-Class Action List
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('post-class')}
                      className="text-sm font-semibold hover:underline"
                      style={{ color: palette.secondary }}
                    >
                      View All
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {preClassLessons.map((l) => {
                      const done = preClassProgress.some((p) => p.lessonId === l.id && p.completed);
                      return (
                        <div key={l.id} className="py-3.5 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-bold" style={{ color: palette.secondary }}>
                              PRE-CLASS · Due {formatDateShort(l.deadline)}
                            </p>
                            <p className="text-base font-bold truncate" style={{ color: palette.primary }}>
                              {l.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('pre-class')}
                            className={`px-4 py-2 text-sm font-semibold rounded-xl shrink-0 ${
                              done
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'border'
                            }`}
                            style={
                              !done
                                ? {
                                    backgroundColor: palette.tintBg,
                                    color: palette.primary,
                                    borderColor: palette.tintBorder,
                                  }
                                : undefined
                            }
                          >
                            {done ? 'Completed' : 'Study Now'}
                          </button>
                        </div>
                      );
                    })}

                    {postClassAssignments.map((a) => {
                      const sub = submissions.find((s) => s.assignmentId === a.id);
                      return (
                        <div key={a.id} className="py-3.5 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-600 capitalize">
                              POST-CLASS · {a.category} · Due {formatDateShort(a.deadline)}
                            </p>
                            <p className="text-base font-bold truncate" style={{ color: palette.primary }}>
                              {a.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveAssignment(a);
                              setTab('post-class');
                            }}
                            className="px-4 py-2 text-sm font-semibold text-white rounded-xl shrink-0 hover:opacity-95"
                            style={{ backgroundColor: palette.primary }}
                          >
                            {sub?.submittedAt ? 'Open Submission' : 'Start Task'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Feedback & Progress */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                        Teacher &amp; AI Feedback
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('ai-feedback')}
                        className="text-sm font-semibold hover:underline"
                        style={{ color: palette.secondary }}
                      >
                        Open All
                      </button>
                    </div>
                    {releasedFeedbackSubs.length === 0 ? (
                      <p className="text-[15px] text-slate-600 py-4">
                        Feedback appears here once Ms. Hung reviews and releases your work.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {releasedFeedbackSubs.slice(0, 3).map((sub) => {
                          const a = postClassAssignments.find((x) => x.id === sub.assignmentId);
                          return (
                            <div
                              key={sub.id}
                              className="p-4 rounded-xl border border-slate-200 bg-sky-50/40 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="font-bold truncate" style={{ color: palette.primary }}>
                                  {a?.title}
                                </span>
                                {sub.teacherScore !== undefined && (
                                  <span className="font-mono-tabular font-bold text-emerald-700 shrink-0">
                                    {sub.teacherScore}/{sub.maxScore}
                                  </span>
                                )}
                              </div>
                              {sub.teacherComments && (
                                <p className="text-sm text-slate-700 line-clamp-2 leading-relaxed">
                                  {sub.teacherComments}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4 shadow-xs">
                    <h2 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      Learning Progress
                    </h2>
                    <div className="space-y-4 text-sm">
                      <div>
                        <div className="flex justify-between mb-1.5">
                          <span className="text-slate-700 font-medium">Overall Task Completion</span>
                          <span className="font-mono-tabular font-bold">{overallRate}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${overallRate}%`, backgroundColor: palette.primary }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between mb-1.5">
                          <span className="text-slate-700 font-medium">Pre-Class Preparation</span>
                          <span className="font-mono-tabular font-bold">{preRate}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${preRate}%`, backgroundColor: palette.secondary }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between mb-1.5">
                          <span className="text-slate-700 font-medium">Post-Class Practice</span>
                          <span className="font-mono-tabular font-bold">{postRate}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${postRate}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. MY CLASSES ==================== */}
          {tab === 'classes' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                  My Classes
                </h2>
                <p className="text-[15px] text-slate-600 mt-1">
                  Access your enrolled English classes or join a new class using Ms. Hung&apos;s invitation code.
                </p>
              </div>

              <form
                onSubmit={handleJoinClass}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-end gap-3.5 shadow-xs"
              >
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Join a Class with Invitation Code
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter class code (e.g. HUNG103, HUNG111, HUNGCLUB)"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono uppercase"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 text-sm font-semibold text-white rounded-xl whitespace-nowrap min-h-[46px]"
                  style={heroGradient}
                >
                  Request to Join
                </button>
              </form>

              {joinMsg && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] font-medium text-emerald-800">
                  {joinMsg}
                </div>
              )}
              {joinErr && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] font-medium text-red-700">
                  {joinErr}
                </div>
              )}

              {enrollments.some((e) => e.status === 'pending') && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-[15px] font-medium text-amber-900">
                  You have a pending class join request awaiting Ms. Hung&apos;s approval.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs hover:shadow-md transition-shadow"
                  >
                    <p className="text-sm font-semibold" style={{ color: palette.secondary }}>
                      {cls.academicYear} · {cls.level}
                    </p>
                    <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                      {cls.name}
                    </h3>
                    <p className="text-[15px] text-slate-700 leading-relaxed">{cls.description}</p>
                    <div className="pt-4 border-t border-slate-100 flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTab('pre-class')}
                        className="px-4 py-2 text-sm font-semibold rounded-xl border"
                        style={{
                          backgroundColor: palette.tintBg,
                          color: palette.primary,
                          borderColor: palette.tintBorder,
                        }}
                      >
                        Pre-Class
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('post-class')}
                        className="px-4 py-2 text-sm font-semibold text-white rounded-xl"
                        style={{ backgroundColor: palette.primary }}
                      >
                        Assignments
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== 3. PRE-CLASS LEARNING ==================== */}
          {tab === 'pre-class' && (
            <PreClassModule
              isTeacher={false}
              classes={classes}
              enrollments={enrollments}
              students={snapshot.students}
              lessons={preClassLessons}
              progressList={preClassProgress}
              externalLinks={externalLinks}
              currentUserId={user.id}
              onRefresh={onRefresh}
              subheading={siteDesign.preClassSubheading}
            />
          )}

          {/* ==================== 4. POST-CLASS PRACTICE ==================== */}
          {tab === 'post-class' && (
            <div className="space-y-6">
              {activeAssignment ? (
                <StudentSubmissionStudio
                  assignment={activeAssignment}
                  submission={submissions.find((s) => s.assignmentId === activeAssignment.id)}
                  attachedLinks={externalLinks.filter((l) =>
                    activeAssignment.externalLinkIds.includes(l.id)
                  )}
                  onClose={() => setActiveAssignment(null)}
                  onRefresh={onRefresh}
                />
              ) : (
                <>
                  <div>
                    <p
                      className="text-sm font-bold uppercase tracking-wider"
                      style={{ color: palette.secondary }}
                    >
                      {siteDesign.postClassSubheading}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1" style={{ color: palette.primary }}>
                      Post-Class Practice &amp; Speaking/Writing Studio
                    </h2>
                  </div>

                  {postClassAssignments.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-base text-slate-500">
                      No post-class assignments available yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {postClassAssignments.map((a) => {
                        const cls = classes.find((c) => c.id === a.classId);
                        const sub = submissions.find((s) => s.assignmentId === a.id);
                        return (
                          <div
                            key={a.id}
                            className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xs hover:shadow-md transition-shadow"
                          >
                            <div className="space-y-2">
                              <p className="text-sm font-medium text-slate-600 capitalize">
                                {cls?.name} · {a.category} · Due {formatDateShort(a.deadline)}
                              </p>
                              <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                                {a.title}
                              </h3>
                              <p className="text-[15px] text-slate-700 line-clamp-3 leading-relaxed">
                                {a.instructions}
                              </p>
                            </div>

                            <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                              <span className="text-sm font-semibold text-slate-700 capitalize">
                                Status: {(sub?.status || 'not_started').replace('_', ' ')}
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveAssignment(a)}
                                className="px-4 py-2.5 text-sm font-semibold text-white rounded-xl hover:opacity-95"
                                style={{ backgroundColor: palette.primary }}
                              >
                                {sub?.submittedAt ? 'Open / Revise' : 'Open Studio'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ==================== 5. MY SUBMISSIONS ==================== */}
          {tab === 'submissions' && (
            <div className="space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                My Submissions
              </h2>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3.5 px-5 font-bold">Assignment</th>
                        <th className="py-3.5 px-5 font-bold">Category</th>
                        <th className="py-3.5 px-5 font-bold">Status</th>
                        <th className="py-3.5 px-5 font-bold text-right">Versions</th>
                        <th className="py-3.5 px-5 font-bold text-right">Submitted</th>
                        <th className="py-3.5 px-5 font-bold text-right">Score</th>
                        <th className="py-3.5 px-5 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {postClassAssignments.map((a) => {
                        const sub = submissions.find((s) => s.assignmentId === a.id);
                        return (
                          <tr key={a.id} className="hover:bg-sky-50/40">
                            <td className="py-3.5 px-5 font-bold" style={{ color: palette.primary }}>
                              {a.title}
                            </td>
                            <td className="py-3.5 px-5 capitalize text-slate-700">{a.category}</td>
                            <td className="py-3.5 px-5 capitalize text-slate-700 font-medium">
                              {(sub?.status || 'not_started').replace('_', ' ')}
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular">
                              {sub?.versions.length || 0}
                            </td>
                            <td className="py-3.5 px-5 text-right tabular-nums text-slate-600">
                              {formatDateShort(sub?.submittedAt)}
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono-tabular font-bold">
                              {sub?.teacherScore !== undefined
                                ? `${sub.teacherScore}/${sub.maxScore}`
                                : '—'}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveAssignment(a);
                                  setTab('post-class');
                                }}
                                className="font-semibold hover:underline"
                                style={{ color: palette.secondary }}
                              >
                                Open
                              </button>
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

          {/* ==================== 6. AI FEEDBACK ==================== */}
          {tab === 'ai-feedback' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                  AI Learning Assistant &amp; Teacher Feedback
                </h2>
                <p className="text-[15px] text-slate-600 mt-1">
                  Review released pronunciation, grammar, vocabulary, and coherence insights approved by Ms. Hung.
                </p>
              </div>

              {releasedFeedbackSubs.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5 shadow-xs">
                  <Sparkles className="w-9 h-9 text-slate-400 mx-auto" />
                  <p className="text-base font-bold" style={{ color: palette.primary }}>
                    No released feedback yet
                  </p>
                  <p className="text-[15px] text-slate-600">
                    Submit a speaking or writing assignment, and Ms. Hung will review and release your personalized AI feedback.
                  </p>
                </div>
              ) : (
                <div className="space-y-8">
                  {releasedFeedbackSubs.map((sub) => {
                    const assign = postClassAssignments.find((a) => a.id === sub.assignmentId);
                    if (!assign) return null;
                    return (
                      <div key={sub.id} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-xl font-bold" style={{ color: palette.primary }}>
                            {assign.title}
                          </h3>
                          <span className="text-sm text-slate-600">
                            Reviewed {formatDateShort(sub.reviewedAt)}
                          </span>
                        </div>
                        <AIFeedbackView
                          submission={sub}
                          assignment={assign}
                          isTeacher={false}
                          onUpdated={onRefresh}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== 7. MY PROGRESS ==================== */}
          {tab === 'progress' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: palette.primary }}>
                  My Progress
                </h2>
                <p className="text-[15px] text-slate-600 mt-1">
                  Track your growth across pre-class readiness, speaking fluency, and writing craft.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5 shadow-xs">
                  <p className="text-sm font-semibold text-slate-600">Overall Completion Rate</p>
                  <p className="font-display text-4xl font-bold tabular-nums" style={{ color: palette.primary }}>
                    {overallRate}%
                  </p>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${overallRate}%`, backgroundColor: palette.primary }} />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5 shadow-xs">
                  <p className="text-sm font-semibold text-slate-600">Pre-Class Preparation Rate</p>
                  <p className="font-display text-4xl font-bold tabular-nums" style={{ color: palette.secondary }}>
                    {preRate}%
                  </p>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${preRate}%`, backgroundColor: palette.secondary }} />
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5 shadow-xs">
                  <p className="text-sm font-semibold text-slate-600">Post-Class Assignment Completion</p>
                  <p className="font-display text-4xl font-bold text-emerald-700 tabular-nums">
                    {postRate}%
                  </p>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${postRate}%` }} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
                  <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                    Speaking Performance Trend
                  </h3>
                  {speakingTrends.length === 0 ? (
                    <p className="text-[15px] text-slate-600">
                      Complete speaking tasks to see your speaking score trajectory here.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {speakingTrends.map((t, i) => (
                        <div key={i} className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold truncate" style={{ color: palette.primary }}>
                              {t.title}
                            </span>
                            <span className="font-mono-tabular font-bold">{t.score}/100</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${t.score}%`, backgroundColor: palette.secondary }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
                  <h3 className="font-display text-lg font-bold" style={{ color: palette.primary }}>
                    Writing Performance Trend
                  </h3>
                  {writingTrends.length === 0 ? (
                    <p className="text-[15px] text-slate-600">
                      Complete writing assignments to track your essay &amp; paragraph progression.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {writingTrends.map((t, i) => (
                        <div key={i} className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold truncate" style={{ color: palette.primary }}>
                              {t.title}
                            </span>
                            <span className="font-mono-tabular font-bold">{t.score}/100</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${t.score}%`, backgroundColor: palette.primary }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 8. NOTIFICATIONS ==================== */}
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
                  className="px-4 py-2.5 text-sm font-semibold bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                  style={{ color: palette.primary }}
                >
                  Mark All Read
                </button>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 shadow-xs overflow-hidden">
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
                        <p className="text-[15px] text-slate-700 mt-1">{n.message}</p>
                        <p className="text-sm text-slate-500 mt-1.5">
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
                          className="text-sm font-semibold whitespace-nowrap hover:underline"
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

          {/* ==================== 9. MY PROFILE ==================== */}
          {tab === 'profile' && (
            <div className="max-w-xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xs">
              <div>
                <h2 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                  My Profile
                </h2>
                <p className="text-sm font-mono-tabular text-slate-600 mt-1">
                  Student ID: {user.studentId || '—'} · Username: {user.username}
                </p>
              </div>

              {profileMsg && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{profileMsg}</span>
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/profile', {
                    method: 'PUT',
                    body: JSON.stringify({
                      name: profileName,
                      email: profileEmail,
                      newPassword: newPass || undefined,
                    }),
                  });
                  setNewPass('');
                  await onRefresh();
                  setProfileMsg('Profile saved.');
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    New Password (optional)
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 text-base font-semibold text-white rounded-xl"
                  style={heroGradient}
                >
                  Update Profile
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
