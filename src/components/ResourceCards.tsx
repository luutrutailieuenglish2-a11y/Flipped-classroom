import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Link2,
  Play,
  Plus,
  Trash2,
  Bookmark,
} from 'lucide-react';
import { apiFetch, formatBytes } from '../lib/api';
import { ExternalLinkResource, LinkSkill, MaterialItem } from '../types';

export const MaterialPreviewCard: React.FC<{
  item: MaterialItem;
  completed?: boolean;
  onToggleComplete?: () => void;
  onRemove?: () => void;
}> = ({ item, completed, onToggleComplete, onRemove }) => {
  const [expandedPdf, setExpandedPdf] = useState(false);
  const isPdf = item.fileName.toLowerCase().endsWith('.pdf') || item.mimeType === 'application/pdf';

  return (
    <div className="border border-slate-200 rounded-2xl bg-white p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 text-[#122B56] flex items-center justify-center shrink-0">
            {item.type === 'video' ? (
              <Film className="w-5 h-5 text-[#0284C7]" />
            ) : item.type === 'audio' ? (
              <Headphones className="w-5 h-5 text-[#0284C7]" />
            ) : item.type === 'image' ? (
              <ImageIcon className="w-5 h-5 text-[#0284C7]" />
            ) : (
              <FileText className="w-5 h-5 text-[#0284C7]" />
            )}
          </div>
          <div className="min-w-0">
            <h4 className="text-base font-bold text-[#122B56] truncate">{item.title || item.fileName}</h4>
            <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
              {item.fileName} · {formatBytes(item.fileSize)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPdf && (
            <button
              type="button"
              onClick={() => setExpandedPdf((v) => !v)}
              className="px-3.5 py-2 text-sm font-semibold text-[#122B56] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
            >
              {expandedPdf ? 'Hide Preview' : 'Preview PDF'}
            </button>
          )}
          {item.downloadable && (
            <a
              href={item.url}
              download={item.fileName}
              className="px-3.5 py-2 text-sm font-semibold text-[#122B56] bg-[#E6F2FF] hover:bg-[#D2E7FF] rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </a>
          )}
          {onToggleComplete && (
            <button
              type="button"
              onClick={onToggleComplete}
              className={`px-3.5 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                completed
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {completed ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              <span>{completed ? 'Completed' : 'Mark Done'}</span>
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label="Remove material"
              className="p-2 text-slate-400 hover:text-red-600 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {item.type === 'video' && (
        <video controls preload="metadata" src={item.url} className="w-full max-h-80 rounded-xl bg-slate-950" />
      )}

      {item.type === 'audio' && (
        <audio controls preload="metadata" src={item.url} className="w-full" />
      )}

      {item.type === 'image' && (
        <img
          src={item.url}
          alt={item.title || item.fileName}
          referrerPolicy="no-referrer"
          className="max-h-80 rounded-xl border border-slate-200 object-contain bg-slate-50"
        />
      )}

      {isPdf && expandedPdf && (
        <iframe
          src={item.url}
          title={item.fileName}
          className="w-full h-96 rounded-xl border border-slate-200 bg-slate-50"
        />
      )}
    </div>
  );
};

export const ExternalLinkCard: React.FC<{
  link: ExternalLinkResource;
  completed?: boolean;
  onToggleComplete?: () => void;
  onRemove?: () => void;
}> = ({ link, completed, onToggleComplete, onRemove }) => {
  const [showEmbed, setShowEmbed] = useState(false);

  return (
    <div className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
        <div className="flex gap-4 min-w-0">
          {link.thumbnailUrl ? (
            <div className="w-32 h-22 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 relative">
              <img
                src={link.thumbnailUrl}
                alt={link.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <p className="text-sm text-slate-600 font-medium">
              {link.platformType} · {link.categorySkill} · {link.domain}
            </p>
            <h4 className="text-base font-bold text-[#122B56] leading-snug">{link.title}</h4>
            {link.description && (
              <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{link.description}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-start">
          {link.canEmbed && link.embedUrl && (
            <button
              type="button"
              onClick={() => setShowEmbed((v) => !v)}
              className="px-3.5 py-2 text-sm font-semibold text-[#122B56] bg-[#E6F2FF] hover:bg-[#D2E7FF] rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span>{showEmbed ? 'Hide Preview' : 'Watch / Preview'}</span>
            </button>
          )}
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 text-sm font-semibold text-white bg-[#122B56] hover:bg-[#1B3E7A] rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <span>Open Resource</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          {onToggleComplete && (
            <button
              type="button"
              onClick={onToggleComplete}
              className={`px-3.5 py-2 text-sm font-semibold rounded-xl inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                completed
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {completed ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              <span>{completed ? 'Completed' : 'Mark Done'}</span>
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label="Detach link"
              className="p-2 text-slate-400 hover:text-red-600 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showEmbed && link.canEmbed && link.embedUrl && (
        <div className="border-t border-slate-200 bg-slate-950 p-2.5">
          <iframe
            src={link.embedUrl}
            title={link.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-72 sm:h-80 rounded-xl bg-white"
          />
        </div>
      )}
    </div>
  );
};

export interface DraftNewLink {
  url: string;
  title: string;
  description: string;
  categorySkill: LinkSkill;
  platformType: string;
  canEmbed: boolean;
  saveToLibrary: boolean;
  visibleToStudents: boolean;
}

export const InlineLinkInserter: React.FC<{
  libraryLinks: ExternalLinkResource[];
  selectedLibraryIds: string[];
  onToggleLibraryLink: (id: string) => void;
  pendingNewLinks: DraftNewLink[];
  onAddNewLink: (lnk: DraftNewLink) => void;
  onRemoveNewLink: (idx: number) => void;
}> = ({
  libraryLinks,
  selectedLibraryIds,
  onToggleLibraryLink,
  pendingNewLinks,
  onAddNewLink,
  onRemoveNewLink,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [skillInput, setSkillInput] = useState<LinkSkill>('General');
  const [saveToLib, setSaveToLib] = useState(true);
  const [visibleToStudents, setVisibleToStudents] = useState(true);
  const [previewInfo, setPreviewInfo] = useState<{ platformType: string; canEmbed: boolean; domain: string } | null>(
    null
  );
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);

  const handleInspectUrl = async (raw: string) => {
    setUrlInput(raw);
    setErr(null);
    if (!raw.trim().startsWith('http')) {
      setPreviewInfo(null);
      return;
    }
    setChecking(true);
    try {
      const res = await apiFetch<{ preview: { platformType: string; canEmbed: boolean; domain: string } }>(
        '/api/links/preview',
        {
          method: 'POST',
          body: JSON.stringify({ url: raw.trim() }),
        }
      );
      setPreviewInfo(res.preview);
      if (!titleInput.trim()) {
        setTitleInput(`${res.preview.platformType} Resource`);
      }
    } catch (e: any) {
      setErr(e.message);
      setPreviewInfo(null);
    } finally {
      setChecking(false);
    }
  };

  const handleAdd = () => {
    if (!urlInput.trim()) return;
    onAddNewLink({
      url: urlInput.trim(),
      title: titleInput.trim() || previewInfo?.platformType || 'Learning Resource',
      description: descInput.trim(),
      categorySkill: skillInput,
      platformType: previewInfo?.platformType || 'External Website',
      canEmbed: previewInfo?.canEmbed ?? false,
      saveToLibrary: saveToLib,
      visibleToStudents,
    });
    setUrlInput('');
    setTitleInput('');
    setDescInput('');
    setPreviewInfo(null);
  };

  return (
    <div className="border border-slate-200 rounded-2xl p-5 bg-sky-50/50 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-bold text-[#122B56]">Learning Links &amp; External Resources</h4>
          <p className="text-sm text-slate-600">
            Attach YouTube videos, Google Docs/Slides, Quizizz, Kahoot!, Wordwall, dictionaries, or any HTTPS link.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowLibraryPicker((v) => !v)}
          className="px-3.5 py-2 text-sm font-semibold text-[#122B56] bg-white border border-slate-300 hover:bg-slate-100 rounded-xl inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Bookmark className="w-4 h-4 text-[#0284C7]" />
          <span>{showLibraryPicker ? 'Hide My Library' : `Reuse from Library (${selectedLibraryIds.length})`}</span>
        </button>
      </div>

      {showLibraryPicker && (
        <div className="border border-slate-200 rounded-xl bg-white p-3.5 max-h-56 overflow-y-auto space-y-2">
          {libraryLinks.length === 0 ? (
            <p className="text-sm text-slate-500">No saved library resources yet.</p>
          ) : (
            libraryLinks.map((lnk) => {
              const checked = selectedLibraryIds.includes(lnk.id);
              return (
                <label
                  key={lnk.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-sky-50/60 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleLibraryLink(lnk.id)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0284C7]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#122B56] truncate">{lnk.title}</p>
                      <p className="text-sm text-slate-500">
                        {lnk.platformType} · {lnk.categorySkill}
                      </p>
                    </div>
                  </div>
                </label>
              );
            })
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1">Paste URL</label>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => handleInspectUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
          {checking && <p className="text-sm text-slate-500 mt-1">Detecting resource type...</p>}
          {previewInfo && (
            <p className="text-sm text-[#0284C7] font-medium mt-1">
              Detected: {previewInfo.platformType} · {previewInfo.canEmbed ? 'Embeddable preview supported' : 'Opens in new tab'}
            </p>
          )}
          {err && <p className="text-sm text-red-600 mt-1">{err}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1">Resource Title</label>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="e.g. Unit 4 Pronunciation Guide"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1">Short Description</label>
          <input
            type="text"
            value={descInput}
            onChange={(e) => setDescInput(e.target.value)}
            placeholder="What should students focus on?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1">Resource Category (Skill)</label>
          <select
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value as LinkSkill)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          >
            <option value="General">General</option>
            <option value="Listening">Listening</option>
            <option value="Speaking">Speaking</option>
            <option value="Reading">Reading</option>
            <option value="Writing">Writing</option>
            <option value="Grammar">Grammar</option>
            <option value="Vocabulary">Vocabulary</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={saveToLib}
              onChange={(e) => setSaveToLib(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#0284C7]"
            />
            <span>Save to My Learning Resources</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={visibleToStudents}
              onChange={(e) => setVisibleToStudents(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#0284C7]"
            />
            <span>Visible to students</span>
          </label>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={!urlInput.trim() || Boolean(err)}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369a1] rounded-xl inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Attach Link</span>
        </button>
      </div>

      {pendingNewLinks.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-slate-200">
          {pendingNewLinks.map((lnk, idx) => (
            <div
              key={`${lnk.url}-${idx}`}
              className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#122B56] truncate">{lnk.title}</p>
                <p className="text-sm text-slate-500 truncate">
                  {lnk.platformType} · {lnk.categorySkill} · {lnk.url}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveNewLink(idx)}
                className="p-1.5 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
