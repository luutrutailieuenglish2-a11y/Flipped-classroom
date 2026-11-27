import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Plus,
  Trash2,
  Upload,
  Users,
  Send,
  Save,
  Award,
} from 'lucide-react';
import { apiFetch, formatDateShort, formatDateTime, uploadFile } from '../lib/api';
import {
  ClassGroup,
  Enrollment,
  ExerciseFormat,
  ExerciseItem,
  ExternalLinkResource,
  MaterialItem,
  PreClassLesson,
  PreClassProgress,
  User,
} from '../types';
import {
  DraftNewLink,
  ExternalLinkCard,
  InlineLinkInserter,
  MaterialPreviewCard,
} from './ResourceCards';

interface PreClassModuleProps {
  isTeacher: boolean;
  classes: ClassGroup[];
  enrollments: Enrollment[];
  students: User[];
  lessons: PreClassLesson[];
  progressList: PreClassProgress[];
  externalLinks: ExternalLinkResource[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
  subheading?: string;
}

const EXERCISE_LABELS: Record<ExerciseFormat, string> = {
  mcq: 'Multiple Choice',
  true_false: 'True / False',
  matching: 'Matching',
  fill_blank: 'Fill in the Blanks',
  sentence_order: 'Sentence Ordering',
  short_answer: 'Short Answer',
  vocab: 'Vocabulary',
  grammar: 'Grammar',
  reading: 'Reading Comprehension',
  listening: 'Listening Comprehension',
};

export const PreClassModule: React.FC<PreClassModuleProps> = ({
  isTeacher,
  classes,
  enrollments,
  students,
  lessons,
  progressList,
  externalLinks,
  currentUserId,
  onRefresh,
  subheading = 'PRE-CLASS: Get Ready Before Class',
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(lessons[0]?.id || null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Teacher Create/Edit Lesson Form
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [objectivesText, setObjectivesText] = useState('');
  const [deadline, setDeadline] = useState(
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [selectedLibraryIds, setSelectedLibraryIds] = useState<string[]>([]);
  const [pendingNewLinks, setPendingNewLinks] = useState<DraftNewLink[]>([]);
  const [uploading, setUploading] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New Exercise sub-form
  const [exFormat, setExFormat] = useState<ExerciseFormat>('mcq');
  const [exPrompt, setExPrompt] = useState('');
  const [exOptionsText, setExOptionsText] = useState('Option A, Option B, Option C, Option D');
  const [exCorrect, setExCorrect] = useState('');
  const [exExplanation, setExExplanation] = useState('');
  const [exPoints, setExPoints] = useState(2);

  // Student local answer state
  const [studentAnswers, setStudentAnswers] = useState<Record<string, Record<string, string>>>({});
  const [submittingProgress, setSubmittingProgress] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);

  const filteredLessons = lessons.filter(
    (l) => selectedClassId === 'all' || l.classId === selectedClassId
  );

  const activeLesson =
    filteredLessons.find((l) => l.id === activeLessonId) || filteredLessons[0] || null;

  const openNewLessonForm = () => {
    setEditingLessonId(null);
    setTitle('');
    setDescription('');
    setClassId(classes[0]?.id || '');
    setObjectivesText('');
    setDeadline(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
    setMaterials([]);
    setExercises([]);
    setSelectedLibraryIds([]);
    setPendingNewLinks([]);
    setShowCreateForm(true);
    setError(null);
  };

  const openEditLessonForm = (lesson: PreClassLesson) => {
    setEditingLessonId(lesson.id);
    setTitle(lesson.title);
    setDescription(lesson.description);
    setClassId(lesson.classId);
    setObjectivesText(lesson.objectives.join('\n'));
    setDeadline(lesson.deadline.slice(0, 10));
    setMaterials(lesson.materials);
    setExercises(lesson.exercises);
    setSelectedLibraryIds(lesson.externalLinkIds);
    setPendingNewLinks([]);
    setShowCreateForm(true);
    setError(null);
  };

  const handleMaterialUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadFile(file, file.name, true);
      setMaterials((prev) => [...prev, uploaded]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddExercise = () => {
    if (!exPrompt.trim()) return;
    const options =
      exFormat === 'mcq' || exFormat === 'vocab' || exFormat === 'grammar' || exFormat === 'reading' || exFormat === 'listening'
        ? exOptionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : exFormat === 'true_false'
        ? ['True', 'False']
        : undefined;

    setExercises((prev) => [
      ...prev,
      {
        id: `ex_${Date.now()}_${prev.length}`,
        format: exFormat,
        prompt: exPrompt.trim(),
        options,
        correctAnswer: exCorrect.trim() || undefined,
        explanation: exExplanation.trim() || undefined,
        points: Number(exPoints) || 2,
      },
    ]);
    setExPrompt('');
    setExCorrect('');
    setExExplanation('');
  };

  const handleSaveLesson = async (status: 'draft' | 'published') => {
    setError(null);
    if (!title.trim() || !classId) {
      setError('Lesson title and target class are required.');
      return;
    }
    setSavingLesson(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        classId,
        objectives: objectivesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        deadline: new Date(deadline).toISOString(),
        status,
        materials,
        exercises,
        externalLinkIds: selectedLibraryIds,
        newLinks: pendingNewLinks,
      };
      if (editingLessonId) {
        await apiFetch(`/api/pre-class/${editingLessonId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        const res = await apiFetch<{ lesson: PreClassLesson }>('/api/pre-class', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setActiveLessonId(res.lesson.id);
      }
      setShowCreateForm(false);
      await onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (id: string) => {
    await apiFetch(`/api/pre-class/${id}`, { method: 'DELETE' });
    setActiveLessonId(null);
    await onRefresh();
  };

  const toggleStudentMaterialOrLink = async (
    lesson: PreClassLesson,
    kind: 'material' | 'link',
    itemId: string
  ) => {
    const existing = progressList.find(
      (p) => p.lessonId === lesson.id && p.studentUserId === currentUserId
    );
    const matIds = new Set(existing?.completedMaterialIds || []);
    const lnkIds = new Set(existing?.completedLinkIds || []);
    if (kind === 'material') {
      if (matIds.has(itemId)) matIds.delete(itemId);
      else matIds.add(itemId);
    } else {
      if (lnkIds.has(itemId)) lnkIds.delete(itemId);
      else lnkIds.add(itemId);
    }
    await apiFetch(`/api/pre-class/${lesson.id}/progress`, {
      method: 'POST',
      body: JSON.stringify({
        completedMaterialIds: Array.from(matIds),
        completedLinkIds: Array.from(lnkIds),
      }),
    });
    await onRefresh();
  };

  const handleSubmitPreClassExercises = async (lesson: PreClassLesson) => {
    setSubmittingProgress(true);
    setProgressMsg(null);
    try {
      const existing = progressList.find(
        (p) => p.lessonId === lesson.id && p.studentUserId === currentUserId
      );
      const mergedAnswers = {
        ...(existing?.exerciseAnswers || {}),
        ...(studentAnswers[lesson.id] || {}),
      };
      const res = await apiFetch<{ progress: PreClassProgress }>(
        `/api/pre-class/${lesson.id}/progress`,
        {
          method: 'POST',
          body: JSON.stringify({
            exerciseAnswers: mergedAnswers,
            submit: true,
          }),
        }
      );
      await onRefresh();
      setProgressMsg(
        `Preparation submitted! Auto-graded score: ${res.progress.autoScore ?? 0}/${res.progress.maxScore}`
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingProgress(false);
    }
  };

  const activeProgress = activeLesson
    ? progressList.find(
        (p) => p.lessonId === activeLesson.id && p.studentUserId === currentUserId
      )
    : undefined;

  const activeLinks = activeLesson
    ? externalLinks.filter((l) => activeLesson.externalLinkIds.includes(l.id))
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#0284C7] uppercase tracking-wider">
            {subheading}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#122B56] mt-1">
            {isTeacher ? 'Pre-Class Materials & Preparation' : 'Pre-Class Learning Modules'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#122B56] min-h-[42px]"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {isTeacher && (
            <button
              type="button"
              onClick={openNewLessonForm}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 whitespace-nowrap min-h-[42px] shadow-xs"
            >
              <Plus className="w-4 h-4 text-[#BAE6FD]" />
              <span>Create Pre-Class Lesson</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* Teacher Create/Edit Lesson Form */}
      {isTeacher && showCreateForm && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-[#122B56]">
              {editingLessonId ? 'Edit Pre-Class Lesson' : 'New Pre-Class Preparation Lesson'}
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-sm font-semibold text-slate-600 hover:text-[#122B56]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Lesson Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unit 5 Preparation: Technology & Society"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Target Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.level})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what students should study before attending class..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Preparation Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Learning Objectives (one per line)
              </label>
              <textarea
                rows={2}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder="Identify key phrasal verbs in context&#10;Practice sentence stress before group discussion"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>
          </div>

          {/* Multimedia Upload */}
          <div className="border border-slate-200 rounded-2xl p-5 space-y-3 bg-slate-50/40">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-[#122B56]">Upload Learning Materials</h4>
                <p className="text-sm text-slate-600">
                  Supports PDF, DOC/DOCX, PPT/PPTX, JPG/PNG/WEBP, MP3/WAV/M4A/OGG, MP4/MOV/WEBM, and ZIP.
                </p>
              </div>
              <label className="px-4 py-2.5 text-sm font-semibold text-[#122B56] bg-[#E6F2FF] hover:bg-[#D2E7FF] rounded-xl inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#0284C7]" />
                <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.mp3,.wav,.m4a,.ogg,.mp4,.mov,.webm,.zip"
                  onChange={handleMaterialUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            {materials.map((m) => (
              <MaterialPreviewCard
                key={m.id}
                item={m}
                onRemove={() => setMaterials((prev) => prev.filter((x) => x.id !== m.id))}
              />
            ))}
          </div>

          {/* Inline External Learning Links */}
          <InlineLinkInserter
            libraryLinks={externalLinks.filter((l) => l.inLibrary)}
            selectedLibraryIds={selectedLibraryIds}
            onToggleLibraryLink={(id) =>
              setSelectedLibraryIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            pendingNewLinks={pendingNewLinks}
            onAddNewLink={(lnk) => setPendingNewLinks((prev) => [...prev, lnk])}
            onRemoveNewLink={(idx) =>
              setPendingNewLinks((prev) => prev.filter((_, i) => i !== idx))
            }
          />

          {/* Interactive Exercises Builder */}
          <div className="border border-slate-200 rounded-2xl p-5 space-y-4">
            <h4 className="text-base font-bold text-[#122B56]">
              Preparation Exercises ({exercises.length})
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 bg-sky-50/50 p-4 rounded-xl border border-sky-200/70">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">Format</label>
                <select
                  value={exFormat}
                  onChange={(e) => setExFormat(e.target.value as ExerciseFormat)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {Object.entries(EXERCISE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 mb-1">Question Prompt</label>
                <input
                  type="text"
                  value={exPrompt}
                  onChange={(e) => setExPrompt(e.target.value)}
                  placeholder="Enter question or instruction..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                />
              </div>

              {(exFormat === 'mcq' ||
                exFormat === 'vocab' ||
                exFormat === 'grammar' ||
                exFormat === 'reading' ||
                exFormat === 'listening') && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-slate-800 mb-1">
                    Options (comma-separated, leave empty for open text)
                  </label>
                  <input
                    type="text"
                    value={exOptionsText}
                    onChange={(e) => setExOptionsText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Correct Answer (for auto-grading)
                </label>
                <input
                  type="text"
                  value={exCorrect}
                  onChange={(e) => setExCorrect(e.target.value)}
                  placeholder="Exact expected answer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Explanation (shown after submission)
                </label>
                <input
                  type="text"
                  value={exExplanation}
                  onChange={(e) => setExExplanation(e.target.value)}
                  placeholder="Why this answer is correct..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                />
              </div>

              <div className="flex items-end gap-2.5">
                <div className="w-24">
                  <label className="block text-sm font-semibold text-slate-800 mb-1">Points</label>
                  <input
                    type="number"
                    min={1}
                    value={exPoints}
                    onChange={(e) => setExPoints(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-mono-tabular"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddExercise}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369a1] rounded-xl"
                >
                  + Add Question
                </button>
              </div>
            </div>

            {exercises.length > 0 && (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {exercises.map((ex, i) => (
                  <div key={ex.id} className="p-3.5 flex items-start justify-between gap-3 text-sm">
                    <div>
                      <p className="font-bold text-[#122B56]">
                        {i + 1}. [{EXERCISE_LABELS[ex.format]}] {ex.prompt}
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {ex.correctAnswer ? `Answer: ${ex.correctAnswer}` : 'Open-ended'} ·{' '}
                        <span className="font-mono-tabular">{ex.points} pts</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExercises((prev) => prev.filter((x) => x.id !== ex.id))}
                      className="text-slate-400 hover:text-red-600 p-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={savingLesson}
              onClick={() => handleSaveLesson('draft')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save as Draft</span>
            </button>
            <button
              type="button"
              disabled={savingLesson}
              onClick={() => handleSaveLesson('published')}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4 text-[#BAE6FD]" />
              <span>{savingLesson ? 'Saving...' : 'Publish Lesson'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Lesson List + Active Lesson Workspace */}
      {filteredLessons.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5 shadow-xs">
          <BookOpen className="w-9 h-9 text-slate-400 mx-auto" />
          <p className="text-base font-bold text-[#122B56]">No pre-class lessons yet</p>
          <p className="text-[15px] text-slate-600">
            {isTeacher
              ? 'Create your first pre-class lesson to share videos, readings, and warm-up exercises.'
              : 'Your teacher has not published pre-class lessons for this class yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Lesson Selector */}
          <div className="lg:col-span-4 space-y-3">
            {filteredLessons.map((lesson) => {
              const cls = classes.find((c) => c.id === lesson.classId);
              const myProg = progressList.find(
                (p) => p.lessonId === lesson.id && p.studentUserId === currentUserId
              );
              const isSelected = activeLesson?.id === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    setActiveLessonId(lesson.id);
                    setProgressMsg(null);
                  }}
                  className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all shadow-xs ${
                    isSelected
                      ? 'bg-[#E6F2FF] border-[#0284C7] shadow-sm'
                      : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50/30'
                  }`}
                >
                  <p className="text-sm text-slate-600 font-medium">
                    {cls?.name || 'Class'} · Due {formatDateShort(lesson.deadline)} ·{' '}
                    <span
                      className={
                        !isTeacher && myProg?.completed
                          ? 'text-emerald-700 font-bold'
                          : isSelected
                          ? 'text-[#0284C7] font-bold'
                          : ''
                      }
                    >
                      {isTeacher
                        ? lesson.status === 'published'
                          ? 'Published'
                          : 'Draft'
                        : myProg?.completed
                        ? 'Completed'
                        : 'Pending'}
                    </span>
                  </p>
                  <h3 className="font-display text-base font-bold text-[#122B56] mt-1.5 leading-snug">
                    {lesson.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 line-clamp-2 leading-relaxed">{lesson.description}</p>
                </button>
              );
            })}
          </div>

          {/* Right Active Lesson Content */}
          {activeLesson && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              {activeLesson.coverImage && (
                <div className="h-52 relative bg-[#122B56]">
                  <img
                    src={activeLesson.coverImage}
                    alt={activeLesson.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#122B56]/90 via-[#122B56]/35 to-transparent" />
                  <div className="absolute bottom-5 left-6 right-6 text-white">
                    <p className="text-sm font-semibold text-[#BAE6FD]">
                      {classes.find((c) => c.id === activeLesson.classId)?.name} · Deadline{' '}
                      {formatDateTime(activeLesson.deadline)}
                    </p>
                    <h3 className="font-display text-2xl font-bold mt-1">{activeLesson.title}</h3>
                  </div>
                </div>
              )}

              <div className="p-6 sm:p-7 space-y-6">
                {!activeLesson.coverImage && (
                  <div className="border-b border-slate-100 pb-4">
                    <p className="text-sm text-slate-600 font-medium">
                      {classes.find((c) => c.id === activeLesson.classId)?.name} · Deadline{' '}
                      {formatDateTime(activeLesson.deadline)}
                    </p>
                    <h3 className="font-display text-2xl font-bold text-[#122B56] mt-1">
                      {activeLesson.title}
                    </h3>
                  </div>
                )}

                {isTeacher && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <span className="text-sm text-slate-600">
                      Status:{' '}
                      <strong className="text-[#122B56]">
                        {activeLesson.status === 'published' ? 'Published to Students' : 'Saved as Draft'}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditLessonForm(activeLesson)}
                        className="px-3.5 py-2 text-sm font-semibold text-[#122B56] bg-slate-100 hover:bg-slate-200 rounded-xl"
                      >
                        Edit Lesson
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLesson(activeLesson.id)}
                        className="px-3.5 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-base text-slate-700 leading-relaxed">{activeLesson.description}</p>
                  {activeLesson.objectives.length > 0 && (
                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200/80">
                      <h4 className="text-sm font-bold text-[#122B56] mb-2">
                        Learning Objectives
                      </h4>
                      <ul className="list-disc pl-5 text-[15px] text-slate-700 space-y-1">
                        {activeLesson.objectives.map((obj, idx) => (
                          <li key={idx}>{obj}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Uploaded Study Materials */}
                {activeLesson.materials.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-display text-lg font-bold text-[#122B56]">
                      Study Materials
                    </h4>
                    {activeLesson.materials.map((m) => (
                      <MaterialPreviewCard
                        key={m.id}
                        item={m}
                        completed={activeProgress?.completedMaterialIds.includes(m.id)}
                        onToggleComplete={
                          !isTeacher
                            ? () => toggleStudentMaterialOrLink(activeLesson, 'material', m.id)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                )}

                {/* External Links */}
                {activeLinks.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-display text-lg font-bold text-[#122B56]">
                      External Learning Links
                    </h4>
                    {activeLinks.map((lnk) => (
                      <ExternalLinkCard
                        key={lnk.id}
                        link={lnk}
                        completed={activeProgress?.completedLinkIds.includes(lnk.id)}
                        onToggleComplete={
                          !isTeacher
                            ? () => toggleStudentMaterialOrLink(activeLesson, 'link', lnk.id)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                )}

                {/* Interactive Exercises */}
                {activeLesson.exercises.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-lg font-bold text-[#122B56]">
                        Pre-Class Readiness Check ({activeLesson.exercises.length} questions)
                      </h4>
                      {!isTeacher && activeProgress?.submittedAt && (
                        <span className="inline-flex items-center gap-2 text-sm font-mono-tabular font-bold text-emerald-700">
                          <Award className="w-5 h-5" />
                          <span>
                            Score: {activeProgress.autoScore}/{activeProgress.maxScore}
                          </span>
                        </span>
                      )}
                    </div>

                    {progressMsg && (
                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] font-medium text-emerald-800 flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>{progressMsg}</span>
                      </div>
                    )}

                    <div className="space-y-4">
                      {activeLesson.exercises.map((ex, idx) => {
                        const savedAns = activeProgress?.exerciseAnswers[ex.id] || '';
                        const currentVal =
                          studentAnswers[activeLesson.id]?.[ex.id] ?? savedAns;
                        const isGraded = Boolean(activeProgress?.submittedAt && ex.correctAnswer);
                        const isCorrect =
                          isGraded &&
                          currentVal.trim().toLowerCase().replace(/\s+/g, ' ') ===
                            ex.correctAnswer!.trim().toLowerCase().replace(/\s+/g, ' ');

                        return (
                          <div
                            key={ex.id}
                            className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-base font-bold text-[#122B56]">
                                {idx + 1}. {ex.prompt}
                              </p>
                              <span className="text-sm font-mono-tabular text-slate-600 shrink-0">
                                {EXERCISE_LABELS[ex.format]} · {ex.points} pts
                              </span>
                            </div>
                            {ex.contextNote && (
                              <p className="text-sm text-slate-600">{ex.contextNote}</p>
                            )}

                            {ex.options && ex.options.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {ex.options.map((opt) => (
                                  <label
                                    key={opt}
                                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-[15px] cursor-pointer transition-colors ${
                                      currentVal === opt
                                        ? 'border-[#0284C7] bg-[#E6F2FF] text-[#122B56] font-semibold'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-sky-50/40'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`ex-${activeLesson.id}-${ex.id}`}
                                      value={opt}
                                      disabled={isTeacher}
                                      checked={currentVal === opt}
                                      onChange={(e) =>
                                        setStudentAnswers((prev) => ({
                                          ...prev,
                                          [activeLesson.id]: {
                                            ...(prev[activeLesson.id] || {}),
                                            [ex.id]: e.target.value,
                                          },
                                        }))
                                      }
                                      className="w-4 h-4"
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            ) : (
                              <input
                                type="text"
                                disabled={isTeacher}
                                value={currentVal}
                                onChange={(e) =>
                                  setStudentAnswers((prev) => ({
                                    ...prev,
                                    [activeLesson.id]: {
                                      ...(prev[activeLesson.id] || {}),
                                      [ex.id]: e.target.value,
                                    },
                                  }))
                                }
                                placeholder={
                                  isTeacher
                                    ? ex.correctAnswer
                                      ? `Expected answer: ${ex.correctAnswer}`
                                      : 'Open student response'
                                    : 'Type your answer...'
                                }
                                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-base"
                              />
                            )}

                            {(isGraded || (isTeacher && ex.explanation)) && (
                              <div
                                className={`p-3.5 rounded-xl text-sm ${
                                  isTeacher
                                    ? 'bg-[#E6F2FF] text-[#122B56]'
                                    : isCorrect
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-amber-50 text-amber-900'
                                }`}
                              >
                                {!isTeacher && (
                                  <span className="font-bold mr-1.5">
                                    {isCorrect ? 'Correct.' : `Answer: ${ex.correctAnswer}.`}
                                  </span>
                                )}
                                {ex.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {!isTeacher && (
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          disabled={submittingProgress}
                          onClick={() => handleSubmitPreClassExercises(activeLesson)}
                          className="px-6 py-3 text-base font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 shadow-xs"
                        >
                          <CheckCircle2 className="w-5 h-5 text-[#BAE6FD]" />
                          <span>
                            {submittingProgress
                              ? 'Grading...'
                              : activeProgress?.submittedAt
                              ? 'Update & Re-Check Answers'
                              : 'Submit Pre-Class Preparation'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Teacher Student Preparation Tracking */}
                {isTeacher && (
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-5 h-5 text-[#0284C7]" />
                      <h4 className="font-display text-base font-bold text-[#122B56]">
                        Student Preparation Completion
                      </h4>
                    </div>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4 font-semibold">Student</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-4 font-semibold text-right">Auto Score</th>
                            <th className="py-3 px-4 font-semibold text-right">Submitted</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {enrollments
                            .filter(
                              (e) =>
                                e.classId === activeLesson.classId && e.status === 'approved'
                            )
                            .map((enr) => {
                              const stu = students.find((s) => s.id === enr.studentUserId);
                              const prog = progressList.find(
                                (p) =>
                                  p.lessonId === activeLesson.id &&
                                  p.studentUserId === enr.studentUserId
                              );
                              return (
                                <tr key={enr.id} className="hover:bg-sky-50/40">
                                  <td className="py-3 px-4 font-semibold text-[#122B56]">
                                    {stu?.name || 'Student'} ({stu?.studentId})
                                  </td>
                                  <td className="py-3 px-4">
                                    {prog?.completed ? (
                                      <span className="text-emerald-700 font-semibold">
                                        Ready for Class
                                      </span>
                                    ) : prog ? (
                                      <span className="text-amber-700 font-semibold">In Progress</span>
                                    ) : (
                                      <span className="text-slate-500">Not Started</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                                    {prog?.autoScore !== null && prog?.autoScore !== undefined
                                      ? `${prog.autoScore}/${prog.maxScore}`
                                      : '—'}
                                  </td>
                                  <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                                    {formatDateShort(prog?.submittedAt)}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
