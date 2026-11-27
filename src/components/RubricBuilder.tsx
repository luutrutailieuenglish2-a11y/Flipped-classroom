import React, { useState } from 'react';
import { CheckCircle2, Edit3, Plus, Scale, Sliders, Trash2 } from 'lucide-react';
import { apiFetch, formatDateShort } from '../lib/api';
import {
  AIRubricCriterion,
  AIRubricTemplate,
  AssignmentCategory,
  RubricAchievementLevel,
} from '../types';

interface RubricBuilderProps {
  rubrics: AIRubricTemplate[];
  onRefresh: () => Promise<void>;
  accentPrimary?: string;
  accentSecondary?: string;
}

const DEFAULT_LEVELS = (): RubricAchievementLevel[] => [
  {
    levelName: 'Exemplary',
    minPercent: 85,
    maxPercent: 100,
    descriptor: 'Consistently exceeds expectations with natural accuracy and clarity.',
  },
  {
    levelName: 'Proficient',
    minPercent: 70,
    maxPercent: 84,
    descriptor: 'Meets expectations with only minor slips that do not hinder communication.',
  },
  {
    levelName: 'Developing',
    minPercent: 50,
    maxPercent: 69,
    descriptor: 'Partially meets expectations; noticeable errors occasionally reduce clarity.',
  },
  {
    levelName: 'Emerging',
    minPercent: 0,
    maxPercent: 49,
    descriptor: 'Needs guided support to fulfill core language and task requirements.',
  },
];

const CATEGORY_OPTIONS: Array<{ value: AssignmentCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All Assignment Types' },
  { value: 'speaking', label: 'Speaking' },
  { value: 'writing', label: 'Writing' },
  { value: 'reading', label: 'Reading' },
  { value: 'listening', label: 'Listening' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'grammar', label: 'Grammar' },
  { value: 'project', label: 'Project' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'multimedia', label: 'Multimedia' },
];

export const RubricBuilder: React.FC<RubricBuilderProps> = ({
  rubrics,
  onRefresh,
  accentPrimary = '#122B56',
  accentSecondary = '#0284C7',
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AssignmentCategory | 'all'>('speaking');
  const [description, setDescription] = useState('');
  const [criteria, setCriteria] = useState<AIRubricCriterion[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const totalWeight = criteria.reduce((sum, c) => sum + (Number(c.weightPercent) || 0), 0);

  const openNewRubric = () => {
    setEditingId(null);
    setTitle('');
    setCategory('speaking');
    setDescription('');
    setCriteria([
      {
        id: `crit_${Date.now()}_1`,
        name: 'Language Accuracy & Grammar',
        weightPercent: 50,
        description: 'Control of target verb tenses, sentence structure, and word form.',
        levels: DEFAULT_LEVELS(),
      },
      {
        id: `crit_${Date.now()}_2`,
        name: 'Communication & Task Completion',
        weightPercent: 50,
        description: 'Relevance, supporting detail, and clear organization of ideas.',
        levels: DEFAULT_LEVELS(),
      },
    ]);
    setError(null);
    setNotice(null);
    setShowEditor(true);
  };

  const openEditRubric = (rubric: AIRubricTemplate) => {
    setEditingId(rubric.id);
    setTitle(rubric.title);
    setCategory(rubric.category);
    setDescription(rubric.description);
    setCriteria(
      rubric.criteria.map((c) => ({
        ...c,
        levels: c.levels.map((l) => ({ ...l })),
      }))
    );
    setError(null);
    setNotice(null);
    setShowEditor(true);
  };

  const handleAddCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        id: `crit_${Date.now()}_${prev.length}`,
        name: 'New Criterion',
        weightPercent: 20,
        description: 'Describe what the AI and teacher should evaluate for this criterion.',
        levels: DEFAULT_LEVELS(),
      },
    ]);
  };

  const handleNormalizeWeights = () => {
    if (!criteria.length) return;
    const sum = criteria.reduce((acc, c) => acc + Math.max(0, Number(c.weightPercent) || 0), 0);
    if (sum === 0) {
      const equal = Math.floor(100 / criteria.length);
      const rem = 100 - equal * criteria.length;
      setCriteria((prev) =>
        prev.map((c, idx) => ({
          ...c,
          weightPercent: equal + (idx === 0 ? rem : 0),
        }))
      );
      return;
    }

    const scaled = criteria.map((c) =>
      Math.round((Math.max(0, Number(c.weightPercent) || 0) / sum) * 100)
    );
    const diff = 100 - scaled.reduce((a, b) => a + b, 0);
    if (scaled.length > 0) scaled[0] += diff;
    setCriteria((prev) =>
      prev.map((c, idx) => ({
        ...c,
        weightPercent: Math.max(1, scaled[idx]),
      }))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!title.trim()) {
      setError('Please enter a rubric title.');
      return;
    }
    if (!criteria.length) {
      setError('Add at least one grading criterion.');
      return;
    }
    if (totalWeight !== 100) {
      setError(`Criterion weights currently total ${totalWeight}%. Click "Normalize to 100%" or adjust weights to sum to 100%.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        description: description.trim(),
        criteria,
      };
      if (editingId) {
        await apiFetch(`/api/rubrics/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice('AI grading rubric updated.');
      } else {
        await apiFetch('/api/rubrics', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('New AI grading rubric created.');
      }
      setShowEditor(false);
      await onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/rubrics/${id}`, { method: 'DELETE' });
      await onRefresh();
      setNotice('Rubric deleted.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p
            className="text-sm font-bold uppercase tracking-wider"
            style={{ color: accentSecondary }}
          >
            AI Assessment Standards
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1" style={{ color: accentPrimary }}>
            AI Rubric Builder
          </h2>
          <p className="text-[15px] text-slate-600 mt-1 max-w-3xl">
            Define custom grading criteria, weightings, and achievement-level descriptors. Linked assignments automatically guide Gemini&apos;s scoring and criterion-by-criterion feedback.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewRubric}
          className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl inline-flex items-center gap-2 whitespace-nowrap min-h-[44px] shadow-xs"
          style={{ backgroundColor: accentPrimary }}
        >
          <Plus className="w-4 h-4" />
          <span>Create AI Rubric</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-[15px] text-red-700 font-medium">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-[15px] text-emerald-800 font-medium flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-6 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="font-display text-xl font-bold" style={{ color: accentPrimary }}>
              {editingId ? 'Edit Custom AI Rubric' : 'New Custom AI Rubric'}
            </h3>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Rubric Name</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. B1 Speaking Fluency & Pronunciation Rubric"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Target Assignment Type
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AssignmentCategory | 'all')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Pedagogical Purpose &amp; Context
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe when to apply this rubric and what level of ESL performance it targets..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>
          </div>

          {/* Weight summary bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-sky-50/70 border border-sky-200/80">
            <div className="flex items-center gap-2.5 text-sm">
              <Scale className="w-5 h-5" style={{ color: accentSecondary }} />
              <span className="font-semibold text-slate-800">Total Criterion Weighting:</span>
              <span
                className={`font-mono-tabular font-bold text-base ${
                  totalWeight === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {totalWeight}% / 100%
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {totalWeight !== 100 && (
                <button
                  type="button"
                  onClick={handleNormalizeWeights}
                  className="px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl"
                >
                  Normalize to 100%
                </button>
              )}
              <button
                type="button"
                onClick={handleAddCriterion}
                className="px-4 py-2 text-sm font-semibold text-white rounded-xl"
                style={{ backgroundColor: accentSecondary }}
              >
                + Add Criterion
              </button>
            </div>
          </div>

          {/* Criteria Cards */}
          <div className="space-y-4">
            {criteria.map((crit, cIdx) => (
              <div
                key={crit.id}
                className="border border-slate-200 rounded-2xl p-5 space-y-4 bg-slate-50/50"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                  <div className="md:col-span-5">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Criterion {cIdx + 1} Name
                    </label>
                    <input
                      type="text"
                      value={crit.name}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[cIdx] = { ...crit, name: e.target.value };
                        setCriteria(next);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-semibold"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Weight (%)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={crit.weightPercent}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[cIdx] = { ...crit, weightPercent: Number(e.target.value) };
                        setCriteria(next);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-mono-tabular"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Evaluation Focus
                    </label>
                    <input
                      type="text"
                      value={crit.description}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[cIdx] = { ...crit, description: e.target.value };
                        setCriteria(next);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>

                  <div className="md:col-span-1 flex justify-end pt-7">
                    <button
                      type="button"
                      onClick={() => setCriteria((prev) => prev.filter((x) => x.id !== crit.id))}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
                      aria-label="Remove criterion"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Achievement Levels */}
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-slate-600 uppercase tracking-wider">
                    Qualitative Achievement Level Descriptors
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {crit.levels.map((lvl, lIdx) => (
                      <div
                        key={lIdx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={lvl.levelName}
                            onChange={(e) => {
                              const next = [...criteria];
                              const levels = [...crit.levels];
                              levels[lIdx] = { ...lvl, levelName: e.target.value };
                              next[cIdx] = { ...crit, levels };
                              setCriteria(next);
                            }}
                            className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 text-sm font-bold"
                            style={{ color: accentPrimary }}
                          />
                          <div className="flex items-center gap-1 text-xs font-mono-tabular text-slate-600">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={lvl.minPercent}
                              onChange={(e) => {
                                const next = [...criteria];
                                const levels = [...crit.levels];
                                levels[lIdx] = { ...lvl, minPercent: Number(e.target.value) };
                                next[cIdx] = { ...crit, levels };
                                setCriteria(next);
                              }}
                              className="w-12 px-1.5 py-1 rounded border border-slate-200 text-center"
                            />
                            <span>–</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={lvl.maxPercent}
                              onChange={(e) => {
                                const next = [...criteria];
                                const levels = [...crit.levels];
                                levels[lIdx] = { ...lvl, maxPercent: Number(e.target.value) };
                                next[cIdx] = { ...crit, levels };
                                setCriteria(next);
                              }}
                              className="w-12 px-1.5 py-1 rounded border border-slate-200 text-center"
                            />
                            <span>%</span>
                          </div>
                        </div>
                        <textarea
                          rows={3}
                          value={lvl.descriptor}
                          onChange={(e) => {
                            const next = [...criteria];
                            const levels = [...crit.levels];
                            levels[lIdx] = { ...lvl, descriptor: e.target.value };
                            next[cIdx] = { ...crit, levels };
                            setCriteria(next);
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white rounded-xl disabled:opacity-60"
              style={{ backgroundColor: accentPrimary }}
            >
              {saving ? 'Saving Rubric...' : editingId ? 'Update AI Rubric' : 'Save AI Rubric'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Rubrics List */}
      {rubrics.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5 shadow-xs">
          <Sliders className="w-9 h-9 text-slate-400 mx-auto" />
          <p className="text-base font-bold" style={{ color: accentPrimary }}>
            No custom AI rubrics yet
          </p>
          <p className="text-[15px] text-slate-600">
            Create your first weighted rubric so AI feedback evaluates student work against your exact standards.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {rubrics.map((rubric) => (
            <div
              key={rubric.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xs"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-600 capitalize">
                      Target: {rubric.category === 'all' ? 'All Assignments' : rubric.category} ·{' '}
                      <span className="tabular-nums">{rubric.criteria.length} criteria</span> · Updated{' '}
                      {formatDateShort(rubric.updatedAt)}
                    </p>
                    <h3
                      className="font-display text-xl font-bold mt-1"
                      style={{ color: accentPrimary }}
                    >
                      {rubric.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditRubric(rubric)}
                      className="p-2 text-slate-600 hover:bg-sky-50 rounded-xl"
                      title="Edit rubric"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rubric.id)}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl"
                      title="Delete rubric"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {rubric.description && (
                  <p className="text-[15px] text-slate-700 leading-relaxed">{rubric.description}</p>
                )}

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {rubric.criteria.map((c) => (
                    <div key={c.id} className="p-4 space-y-1.5 bg-slate-50/40">
                      <div className="flex items-center justify-between gap-2 text-[15px]">
                        <span className="font-bold" style={{ color: accentPrimary }}>
                          {c.name}
                        </span>
                        <span className="font-mono-tabular font-bold" style={{ color: accentSecondary }}>
                          {c.weightPercent}%
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">{c.description}</p>
                      <p className="text-sm text-slate-500 tabular-nums">
                        Levels: {c.levels.map((l) => `${l.levelName} (${l.minPercent}–${l.maxPercent}%)`).join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
