import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Eye,
  EyeOff,
  Folder,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import { apiFetch, formatDateShort } from '../lib/api';
import { ClassGroup, ExternalLinkResource, LinkSkill } from '../types';

interface LearningResourcesManagerProps {
  links: ExternalLinkResource[];
  classes: ClassGroup[];
  onRefresh: () => Promise<void>;
}

const SKILLS: Array<LinkSkill | 'All'> = [
  'All',
  'Listening',
  'Speaking',
  'Reading',
  'Writing',
  'Grammar',
  'Vocabulary',
  'General',
];

export const LearningResourcesManager: React.FC<LearningResourcesManagerProps> = ({
  links,
  classes,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [skillFilter, setSkillFilter] = useState<LinkSkill | 'All'>('All');
  const [folderFilter, setFolderFilter] = useState('All');
  const [showAddForm, setShowAddForm] = useState(false);

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categorySkill, setCategorySkill] = useState<LinkSkill>('Listening');
  const [folder, setFolder] = useState('Core Curriculum');
  const [tags, setTags] = useState('');
  const [classId, setClassId] = useState('');
  const [visibleToStudents, setVisibleToStudents] = useState(true);
  const [availableFrom, setAvailableFrom] = useState('');
  const [availableUntil, setAvailableUntil] = useState('');
  const [previewMeta, setPreviewMeta] = useState<{
    platformType: string;
    canEmbed: boolean;
    domain: string;
    thumbnailUrl?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeEmbedId, setActiveEmbedId] = useState<string | null>(null);

  const folders = useMemo(() => {
    const set = new Set<string>();
    links.forEach((l) => {
      if (l.folder) set.add(l.folder);
    });
    return ['All', ...Array.from(set)];
  }, [links]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((l) => {
      if (skillFilter !== 'All' && l.categorySkill !== skillFilter) return false;
      if (folderFilter !== 'All' && (l.folder || '') !== folderFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        l.platformType.toLowerCase().includes(q) ||
        l.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [links, search, skillFilter, folderFilter]);

  const inspectUrl = async (raw: string) => {
    setUrl(raw);
    setError(null);
    if (!raw.trim().startsWith('http')) {
      setPreviewMeta(null);
      return;
    }
    try {
      const res = await apiFetch<{ preview: any }>('/api/links/preview', {
        method: 'POST',
        body: JSON.stringify({ url: raw.trim() }),
      });
      setPreviewMeta(res.preview);
      if (!title.trim()) setTitle(`${res.preview.platformType} Learning Activity`);
    } catch (e: any) {
      setError(e.message);
      setPreviewMeta(null);
    }
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/links', {
        method: 'POST',
        body: JSON.stringify({
          url,
          title,
          description,
          categorySkill,
          folder,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          classId: classId || undefined,
          attachTo: 'library',
          inLibrary: true,
          visibleToStudents,
          availableFrom: availableFrom || undefined,
          availableUntil: availableUntil || undefined,
        }),
      });
      setUrl('');
      setTitle('');
      setDescription('');
      setTags('');
      setPreviewMeta(null);
      setShowAddForm(false);
      await onRefresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleVisibility = async (link: ExternalLinkResource) => {
    await apiFetch(`/api/links/${link.id}`, {
      method: 'PUT',
      body: JSON.stringify({ visibleToStudents: !link.visibleToStudents }),
    });
    await onRefresh();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/links/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#122B56]">
            My Learning Resources
          </h2>
          <p className="text-[15px] text-slate-600 mt-1">
            Save, organize, and reuse YouTube clips, Google Docs/Slides, Quizizz, Kahoot!, Wordwall, and dictionary links across lessons.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap min-h-[44px]"
        >
          <BookmarkPlus className="w-4 h-4 text-[#BAE6FD]" />
          <span>{showAddForm ? 'Close Form' : 'Add Learning Link'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSaveLink}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs"
        >
          <h3 className="font-display text-lg font-bold text-[#122B56]">
            Add External Learning Resource
          </h3>
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Paste URL</label>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => inspectUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://wordwall.net/..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
              {previewMeta && (
                <p className="text-sm text-[#0284C7] font-medium mt-1">
                  Platform: {previewMeta.platformType} · {previewMeta.canEmbed ? 'Embed preview supported' : 'Opens in new tab'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Resource Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cambridge Phrasal Verbs Reference"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief instructions or context for students"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Skill Category</label>
              <select
                value={categorySkill}
                onChange={(e) => setCategorySkill(e.target.value as LinkSkill)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
              >
                {SKILLS.filter((s) => s !== 'All').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Folder</label>
              <input
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="e.g. Pronunciation & Fluency"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Tags (comma separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="b1, speaking, unit-4"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Assign to Class (Optional)</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
              >
                <option value="">Library Only (Reusable across classes)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.level})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Available From (Optional)</label>
              <input
                type="date"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Available Until (Optional)</label>
              <input
                type="date"
                value={availableUntil}
                onChange={(e) => setAvailableUntil(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={visibleToStudents}
                onChange={(e) => setVisibleToStudents(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0284C7]"
              />
              <span>Visible to enrolled students</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369a1] rounded-xl disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Resource'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3.5">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, platform, description, or tag..."
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <Folder className="w-5 h-5 text-slate-500 shrink-0" />
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-base bg-white"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f === 'All' ? 'All Folders' : f}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl w-fit">
          {SKILLS.map((sk) => (
            <button
              key={sk}
              type="button"
              onClick={() => setSkillFilter(sk)}
              className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                skillFilter === sk
                  ? 'bg-white text-[#122B56] shadow-sm'
                  : 'text-slate-600 hover:text-[#122B56]'
              }`}
            >
              {sk}
            </button>
          ))}
        </div>
      </div>

      {/* Resource List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2 shadow-xs">
          <p className="text-base font-bold text-[#122B56]">No matching learning links</p>
          <p className="text-[15px] text-slate-600">
            Adjust your skill/folder filter or add a new educational link above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((lnk) => {
            const clsName = classes.find((c) => c.id === lnk.classId)?.name;
            const isEmbedOpen = activeEmbedId === lnk.id;
            return (
              <div
                key={lnk.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs"
              >
                <div className="p-5 sm:p-6 space-y-3">
                  <div className="flex gap-4">
                    {lnk.thumbnailUrl && (
                      <img
                        src={lnk.thumbnailUrl}
                        alt={lnk.title}
                        referrerPolicy="no-referrer"
                        className="w-28 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm text-slate-600 font-medium">
                        {lnk.platformType} · {lnk.categorySkill}
                        {lnk.folder ? ` · ${lnk.folder}` : ''}
                        {clsName ? ` · ${clsName}` : ''}
                      </p>
                      <h4 className="font-display text-lg font-bold text-[#122B56] leading-snug">
                        {lnk.title}
                      </h4>
                    </div>
                  </div>

                  {lnk.description && (
                    <p className="text-[15px] text-slate-700 leading-relaxed">{lnk.description}</p>
                  )}

                  <div className="text-sm text-slate-500 flex flex-wrap items-center gap-2">
                    <span className={lnk.visibleToStudents ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                      {lnk.visibleToStudents ? 'Visible to students' : 'Hidden from students'}
                    </span>
                    {lnk.tags.length > 0 && (
                      <>
                        <span>·</span>
                        <span>Tags: {lnk.tags.join(', ')}</span>
                      </>
                    )}
                    {(lnk.availableFrom || lnk.availableUntil) && (
                      <>
                        <span>·</span>
                        <span>
                          Window: {formatDateShort(lnk.availableFrom)} – {formatDateShort(lnk.availableUntil)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {isEmbedOpen && lnk.canEmbed && lnk.embedUrl && (
                  <div className="border-t border-slate-200 bg-slate-950 p-2.5">
                    <iframe
                      src={lnk.embedUrl}
                      title={lnk.title}
                      allowFullScreen
                      className="w-full h-64 rounded-xl bg-white"
                    />
                  </div>
                )}

                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleVisibility(lnk)}
                      className="px-3 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl inline-flex items-center gap-1.5"
                    >
                      {lnk.visibleToStudents ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      <span>{lnk.visibleToStudents ? 'Visible' : 'Hidden'}</span>
                    </button>
                    {lnk.canEmbed && lnk.embedUrl && (
                      <button
                        type="button"
                        onClick={() => setActiveEmbedId(isEmbedOpen ? null : lnk.id)}
                        className="px-3 py-2 text-sm font-semibold text-[#122B56] bg-[#E6F2FF] hover:bg-[#D2E7FF] rounded-xl inline-flex items-center gap-1.5"
                      >
                        <Play className="w-4 h-4" />
                        <span>{isEmbedOpen ? 'Hide' : 'Preview'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-1.5"
                    >
                      <span>Open Resource</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(lnk.id)}
                      aria-label="Delete link"
                      className="p-2 text-slate-400 hover:text-red-600 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
