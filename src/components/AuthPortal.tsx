import React, { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, KeyRound, UserCheck, UserPlus, ArrowRight, ShieldCheck } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import {
  DEFAULT_SITE_DESIGN,
  getAccentPalette,
  getHeroGradientStyle,
  getWallpaperImageOverlayStyle,
  getWallpaperWrapperStyle,
} from '../lib/theme';
import { SiteDesignConfig, User } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthStatus {
  teacherClaimed: boolean;
  usesEnvPasscode: boolean;
  teacherEmail: string;
  unactivatedStudents: {
    id: string;
    name: string;
    studentId: string;
    username: string;
    email: string;
  }[];
}

interface AuthPortalProps {
  onAuthenticated: (user: User) => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'teacher' | 'student' | 'register'>('teacher');
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [siteDesign, setSiteDesign] = useState<SiteDesignConfig>(DEFAULT_SITE_DESIGN);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Teacher fields
  const [teacherIdentifier, setTeacherIdentifier] = useState('ms.hung@englishclass.edu');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  // Student login / activation fields
  const [studentMode, setStudentMode] = useState<'signin' | 'activate'>('signin');
  const [studentIdentifier, setStudentIdentifier] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [activateId, setActivateId] = useState('');
  const [activatePassword, setActivatePassword] = useState('');

  // Registration fields
  const [regName, setRegName] = useState('');
  const [regStudentId, setRegStudentId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regClassCode, setRegClassCode] = useState('');

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await apiFetch<AuthStatus>('/api/auth/status');
      setStatus(res);
      if (res.unactivatedStudents.length > 0 && !activateId) {
        setActivateId(res.unactivatedStudents[0].studentId);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    loadStatus();
    apiFetch<{ siteDesign: SiteDesignConfig }>('/api/design')
      .then((res) => {
        if (res.siteDesign) setSiteDesign(res.siteDesign);
      })
      .catch(() => {
        // Keep default design on transient error
      });
  }, []);

  const palette = getAccentPalette(siteDesign);
  const heroGradient = getHeroGradientStyle(palette);
  const wallpaperStyle = getWallpaperWrapperStyle(siteDesign);
  const wallpaperOverlayStyle = getWallpaperImageOverlayStyle(siteDesign);

  const handleTeacherClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (claimPassword.length < 6) {
      setError('Please choose a password of at least 6 characters.');
      return;
    }
    if (claimPassword !== claimConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/claim-teacher', {
        method: 'POST',
        body: JSON.stringify({ password: claimPassword }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent, role: 'teacher' | 'student') => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const identifier = role === 'teacher' ? teacherIdentifier : studentIdentifier;
      const password = role === 'teacher' ? teacherPassword : studentPassword;
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, role }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      if (role === 'student' && err.message.toLowerCase().includes('activated')) {
        setStudentMode('activate');
        setActivateId(studentIdentifier);
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/activate-student', {
        method: 'POST',
        body: JSON.stringify({ studentId: activateId, password: activatePassword }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register-student', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          studentId: regStudentId,
          email: regEmail,
          password: regPassword,
          classCode: regClassCode,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col relative" style={wallpaperStyle}>
      {wallpaperOverlayStyle && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0"
          style={wallpaperOverlayStyle}
        />
      )}
      {/* Top Bar */}
      <header className="relative z-10 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <BrandLogo
            title={siteDesign.siteTitle}
            tagline={siteDesign.siteTagline}
            primaryColor={palette.primary}
            secondaryColor={palette.secondary}
            accentColor={palette.badgeText}
          />
          <div className="hidden md:flex items-center gap-6 text-[15px] font-medium text-slate-600">
            <span>Pre-Class Preparation</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Speaking &amp; Writing Practice</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>AI Language Coaching</span>
          </div>
          <button
            type="button"
            onClick={() => setTab(tab === 'student' ? 'teacher' : 'student')}
            className="px-5 py-2.5 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 border"
            style={{
              backgroundColor: palette.tintBg,
              color: palette.primary,
              borderColor: palette.tintBorder,
            }}
          >
            {tab === 'student' ? 'Teacher Portal' : 'Student Portal'}
          </button>
        </div>
      </header>

      {/* Main Split */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Editorial Hero */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
          <div className="relative h-72 sm:h-80" style={{ backgroundColor: palette.primary }}>
            <img
              src={siteDesign.heroImageUrl}
              alt="Sunlit English study room with books and study materials"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, ${palette.primary}F0 0%, ${palette.primary}73 55%, transparent 100%)`,
              }}
            />
            <div className="absolute bottom-6 left-7 right-7 text-white">
              <p className="text-sm font-semibold tracking-wide mb-1.5" style={{ color: palette.badgeText }}>
                {siteDesign.heroKicker}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
                {siteDesign.heroHeadline}
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between">
            {siteDesign.heroSubheading && (
              <p className="text-base text-slate-700 leading-relaxed">{siteDesign.heroSubheading}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className="p-4 rounded-xl border space-y-2"
                style={{ backgroundColor: palette.softSurface, borderColor: palette.tintBorder }}
              >
                <div className="flex items-center gap-2.5 text-[15px] font-bold" style={{ color: palette.primary }}>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: palette.tintBg }}
                  >
                    <BookOpen className="w-4 h-4" style={{ color: palette.secondary }} />
                  </div>
                  <span>{siteDesign.preClassSubheading}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Watch videos, listen to audio clips, explore curated links, and check your readiness with instant exercises.
                </p>
              </div>
              <div
                className="p-4 rounded-xl border space-y-2"
                style={{ backgroundColor: palette.softSurface, borderColor: palette.tintBorder }}
              >
                <div className="flex items-center gap-2.5 text-[15px] font-bold" style={{ color: palette.primary }}>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: palette.tintBg }}
                  >
                    <GraduationCap className="w-4 h-4" style={{ color: palette.secondary }} />
                  </div>
                  <span>{siteDesign.postClassSubheading}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Record speaking pitches in your browser, draft essays with live word counts, and receive Ms. Hung&apos;s AI-assisted feedback.
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200 flex items-center gap-4">
              <img
                src={siteDesign.teacherAvatarUrl}
                alt="Ms. Hung portrait"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border-2 shrink-0"
                style={{ borderColor: palette.tintBorder }}
              />
              <div className="min-w-0">
                <p className="text-base font-bold" style={{ color: palette.primary }}>
                  Ms. Nguyen Tran Lam Hung
                </p>
                <p className="text-sm text-slate-600">
                  Lead English Instructor · Class 10/3, Class 11/1 &amp; English Club
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Authentication Card */}
        <section className="lg:col-span-6 bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-2xl p-6 sm:p-9 flex flex-col justify-center shadow-sm">
          {/* Segmented Role Tabs */}
          <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl mb-7">
            <button
              type="button"
              onClick={() => {
                setTab('teacher');
                setError(null);
              }}
              className={`flex-1 py-3 px-3 text-sm sm:text-[15px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'teacher'
                  ? 'bg-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              style={tab === 'teacher' ? { color: palette.primary } : undefined}
            >
              Teacher (Ms. Hung)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('student');
                setError(null);
              }}
              className={`flex-1 py-3 px-3 text-sm sm:text-[15px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'student'
                  ? 'bg-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              style={tab === 'student' ? { color: palette.primary } : undefined}
            >
              Student Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`flex-1 py-3 px-3 text-sm sm:text-[15px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              style={tab === 'register' ? { color: palette.primary } : undefined}
            >
              New Student
            </button>
          </div>

          {error && (
            <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] text-red-700 font-medium">
              {error}
            </div>
          )}

          {loadingStatus ? (
            <div className="py-16 text-center text-base text-slate-500">Checking classroom access...</div>
          ) : tab === 'teacher' ? (
            !status?.teacherClaimed && !status?.usesEnvPasscode ? (
              <form onSubmit={handleTeacherClaim} className="space-y-5">
                <div
                  className="p-4 rounded-xl border space-y-1.5"
                  style={{ backgroundColor: palette.tintBg, borderColor: palette.tintBorder }}
                >
                  <div className="flex items-center gap-2 text-base font-bold" style={{ color: palette.primary }}>
                    <ShieldCheck className="w-5 h-5" style={{ color: palette.secondary }} />
                    <span>First-Run Teacher Setup</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    Set Ms. Hung&apos;s administrator password to secure your classes, student submissions, and AI feedback controls.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Teacher Account
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={status?.teacherEmail || 'ms.hung@englishclass.edu'}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-base text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Create Teacher Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={claimConfirm}
                    onChange={(e) => setClaimConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60 shadow-sm"
                  style={heroGradient}
                >
                  <KeyRound className="w-5 h-5" />
                  <span>{submitting ? 'Setting up...' : 'Claim Teacher Account & Enter'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => handleLogin(e, 'teacher')} className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                    Teacher Sign In
                  </h2>
                  <p className="text-[15px] text-slate-600 mt-1">
                    Access Ms. Hung&apos;s classes, pre/post-class modules, and AI grading desk.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherIdentifier}
                    onChange={(e) => setTeacherIdentifier(e.target.value)}
                    placeholder="ms.hung@englishclass.edu"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={teacherPassword}
                    onChange={(e) => setTeacherPassword(e.target.value)}
                    placeholder="Enter your teacher password"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60 shadow-sm"
                  style={heroGradient}
                >
                  <span>{submitting ? 'Signing in...' : 'Sign In as Teacher'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            )
          ) : tab === 'student' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                    {studentMode === 'signin' ? 'Student Sign In' : 'Activate Student Profile'}
                  </h2>
                  <p className="text-[15px] text-slate-600 mt-1">
                    {studentMode === 'signin'
                      ? 'Sign in with your email, username, or Student ID.'
                      : 'First time logging in? Pick your roster profile and set your password.'}
                  </p>
                </div>
                {status && status.unactivatedStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudentMode(studentMode === 'signin' ? 'activate' : 'signin');
                      setError(null);
                    }}
                    className="text-sm font-semibold hover:underline whitespace-nowrap shrink-0"
                    style={{ color: palette.secondary }}
                  >
                    {studentMode === 'signin' ? 'First-time activation' : 'Back to sign in'}
                  </button>
                )}
              </div>

              {studentMode === 'signin' ? (
                <form onSubmit={(e) => handleLogin(e, 'student')} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Email, Username, or Student ID
                    </label>
                    <input
                      type="text"
                      required
                      value={studentIdentifier}
                      onChange={(e) => setStudentIdentifier(e.target.value)}
                      placeholder="e.g. HS10301 or minhanh103"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60 shadow-sm"
                    style={heroGradient}
                  >
                    <span>{submitting ? 'Signing in...' : 'Sign In as Student'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleActivateStudent} className="space-y-5">
                  {status && status.unactivatedStudents.length > 0 && (
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Select Unactivated Roster Profile
                      </label>
                      <select
                        value={activateId}
                        onChange={(e) => setActivateId(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                      >
                        {status.unactivatedStudents.map((s) => (
                          <option key={s.id} value={s.studentId}>
                            {s.name} ({s.studentId})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Student ID
                    </label>
                    <input
                      type="text"
                      required
                      value={activateId}
                      onChange={(e) => setActivateId(e.target.value)}
                      placeholder="e.g. HS10301"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Set Your Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={activatePassword}
                      onChange={(e) => setActivatePassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60 shadow-sm"
                    style={{ backgroundColor: palette.secondary }}
                  >
                    <UserCheck className="w-5 h-5" />
                    <span>{submitting ? 'Activating...' : 'Activate & Enter Class'}</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleRegisterStudent} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold" style={{ color: palette.primary }}>
                  New Student Registration
                </h2>
                <p className="text-[15px] text-slate-600 mt-1">
                  Create your student account and optionally request to join a class with an invitation code.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Tran Bao Ngoc"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Student ID</label>
                  <input
                    type="text"
                    required
                    value={regStudentId}
                    onChange={(e) => setRegStudentId(e.target.value)}
                    placeholder="e.g. HS10315"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="student@school.edu"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="6+ characters"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Class Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={regClassCode}
                    onChange={(e) => setRegClassCode(e.target.value.toUpperCase())}
                    placeholder="e.g. HUNG103"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 disabled:opacity-60 shadow-sm"
                style={heroGradient}
              >
                <UserPlus className="w-5 h-5" />
                <span>{submitting ? 'Creating account...' : 'Create Student Account'}</span>
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
};
