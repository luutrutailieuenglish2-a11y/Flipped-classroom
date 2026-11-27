import React, { useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Palette, RotateCcw, Type, Upload } from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import {
  ACCENT_THEMES,
  PRESET_HERO_IMAGES,
  PRESET_TEACHER_AVATARS,
  WALLPAPER_SWATCHES,
  getAccentPalette,
  getHeroGradientStyle,
} from '../lib/theme';
import { AccentTheme, SiteDesignConfig } from '../types';

interface DesignCustomizerProps {
  design: SiteDesignConfig;
  onUpdated: () => Promise<void>;
}

export const DesignCustomizer: React.FC<DesignCustomizerProps> = ({ design, onUpdated }) => {
  const [form, setForm] = useState<SiteDesignConfig>(design);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'hero' | 'avatar' | 'wallpaper' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(design);
  }, [design]);

  const activePalette = getAccentPalette(form);
  const heroGradient = getHeroGradientStyle(activePalette);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'hero' | 'avatar' | 'wallpaper'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingField(field);
    try {
      const uploaded = await uploadFile(file, file.name, true);
      if (field === 'hero') {
        setForm((prev) => ({ ...prev, heroImageUrl: uploaded.url }));
      } else if (field === 'avatar') {
        setForm((prev) => ({ ...prev, teacherAvatarUrl: uploaded.url }));
      } else {
        setForm((prev) => ({
          ...prev,
          wallpaperType: 'image',
          wallpaperImageUrl: uploaded.url,
        }));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/design', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await onUpdated();
      setNotice('Website design updated across login, teacher, and student portals.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ siteDesign: SiteDesignConfig }>('/api/design', {
        method: 'PUT',
        body: JSON.stringify({ reset: true }),
      });
      setForm(res.siteDesign);
      await onUpdated();
      setNotice('Restored default Ms. Hung studio theme and imagery.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p
            className="text-sm font-bold uppercase tracking-wider"
            style={{ color: activePalette.secondary }}
          >
            Brand &amp; Visual Studio
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1" style={{ color: activePalette.primary }}>
            Customize Website Design
          </h2>
          <p className="text-[15px] text-slate-600 mt-1">
            Adjust the hero banner picture, teacher portrait, subheadings, background wallpaper, and accent color theme.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={saving}
          className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2 whitespace-nowrap min-h-[42px]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset to Default</span>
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

      {/* Live Preview Strip */}
      <div
        className="border border-slate-200 rounded-2xl p-6 space-y-4 overflow-hidden relative shadow-sm"
        style={{
          backgroundColor: form.wallpaperColor || '#F2F7FF',
          backgroundImage:
            form.wallpaperType === 'pattern'
              ? `radial-gradient(rgba(18, 43, 86, ${form.wallpaperOpacity || 0.14}) 1.25px, transparent 1.25px)`
              : undefined,
          backgroundSize: form.wallpaperType === 'pattern' ? '22px 22px' : undefined,
        }}
      >
        {form.wallpaperType === 'image' && form.wallpaperImageUrl && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: `url("${form.wallpaperImageUrl}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: form.wallpaperOpacity,
            }}
          />
        )}
        <div className="relative z-10 flex items-center justify-between text-sm text-slate-600">
          <span className="font-bold" style={{ color: activePalette.primary }}>
            Live Portal Preview · {form.siteTitle}
          </span>
          <span className="font-medium">{form.siteTagline}</span>
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 relative h-52 rounded-xl overflow-hidden bg-slate-900">
            <img
              src={form.heroImageUrl}
              alt="Hero banner preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, ${activePalette.primary}F0 0%, ${activePalette.primary}66 55%, transparent 100%)`,
              }}
            />
            <div className="absolute bottom-5 left-5 right-5 text-white space-y-1">
              <p className="text-sm font-semibold" style={{ color: activePalette.badgeText }}>
                {form.heroKicker}
              </p>
              <p className="font-display text-xl font-bold leading-snug">{form.heroHeadline}</p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white/95 border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-bold" style={{ color: activePalette.secondary }}>
                {form.preClassSubheading}
              </p>
              <p className="text-sm text-slate-700 line-clamp-2 leading-relaxed">{form.heroSubheading}</p>
              <p className="text-sm font-bold pt-1" style={{ color: activePalette.secondary }}>
                {form.postClassSubheading}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
              <img
                src={form.teacherAvatarUrl}
                alt="Teacher portrait preview"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div>
                <p className="text-sm font-bold" style={{ color: activePalette.primary }}>
                  Ms. Nguyen Tran Lam Hung
                </p>
                <p className="text-sm text-slate-600">Theme: {activePalette.label}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Form Sections */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Pictures */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: activePalette.tintBg }}>
              <ImageIcon className="w-5 h-5" style={{ color: activePalette.secondary }} />
            </div>
            <h3 className="font-display text-lg font-bold" style={{ color: activePalette.primary }}>
              Pictures &amp; Teacher Portrait
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Hero Banner Image */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800">
                Hero Classroom Banner Picture
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_HERO_IMAGES.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, heroImageUrl: preset.url }))}
                    className={`px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors ${
                      form.heroImageUrl === preset.url
                        ? 'text-white border-transparent'
                        : 'text-slate-700 bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                    style={
                      form.heroImageUrl === preset.url
                        ? { backgroundColor: activePalette.primary }
                        : undefined
                    }
                  >
                    {preset.label}
                  </button>
                ))}
                <label className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" style={{ color: activePalette.secondary }} />
                  <span>{uploadingField === 'hero' ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    disabled={uploadingField === 'hero'}
                    onChange={(e) => handleImageUpload(e, 'hero')}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={form.heroImageUrl}
                onChange={(e) => setForm((p) => ({ ...p, heroImageUrl: e.target.value }))}
                placeholder="Image URL or /api/files/..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            {/* Teacher Avatar */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800">
                Ms. Hung Portrait Picture
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_TEACHER_AVATARS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, teacherAvatarUrl: preset.url }))}
                    className={`px-3.5 py-2 text-sm font-semibold rounded-xl border transition-colors ${
                      form.teacherAvatarUrl === preset.url
                        ? 'text-white border-transparent'
                        : 'text-slate-700 bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                    style={
                      form.teacherAvatarUrl === preset.url
                        ? { backgroundColor: activePalette.primary }
                        : undefined
                    }
                  >
                    {preset.label}
                  </button>
                ))}
                <label className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" style={{ color: activePalette.secondary }} />
                  <span>{uploadingField === 'avatar' ? 'Uploading...' : 'Upload Portrait'}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    disabled={uploadingField === 'avatar'}
                    onChange={(e) => handleImageUpload(e, 'avatar')}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={form.teacherAvatarUrl}
                onChange={(e) => setForm((p) => ({ ...p, teacherAvatarUrl: e.target.value }))}
                placeholder="Image URL or /api/files/..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </section>

        {/* 2. Headings & Subheadings */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: activePalette.tintBg }}>
              <Type className="w-5 h-5" style={{ color: activePalette.secondary }} />
            </div>
            <h3 className="font-display text-lg font-bold" style={{ color: activePalette.primary }}>
              Headings &amp; Subheadings
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Website Title</label>
              <input
                type="text"
                value={form.siteTitle}
                onChange={(e) => setForm((p) => ({ ...p, siteTitle: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Brand Tagline</label>
              <input
                type="text"
                value={form.siteTagline}
                onChange={(e) => setForm((p) => ({ ...p, siteTagline: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Hero Kicker</label>
              <input
                type="text"
                value={form.heroKicker}
                onChange={(e) => setForm((p) => ({ ...p, heroKicker: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Hero Headline</label>
              <input
                type="text"
                value={form.heroHeadline}
                onChange={(e) => setForm((p) => ({ ...p, heroHeadline: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Hero Subheading
              </label>
              <textarea
                rows={2}
                value={form.heroSubheading}
                onChange={(e) => setForm((p) => ({ ...p, heroSubheading: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Pre-Class Module Subheading
              </label>
              <input
                type="text"
                value={form.preClassSubheading}
                onChange={(e) => setForm((p) => ({ ...p, preClassSubheading: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Post-Class Module Subheading
              </label>
              <input
                type="text"
                value={form.postClassSubheading}
                onChange={(e) => setForm((p) => ({ ...p, postClassSubheading: e.target.value }))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-base"
              />
            </div>
          </div>
        </section>

        {/* 3. Wallpaper & Accent Theme */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: activePalette.tintBg }}>
              <Palette className="w-5 h-5" style={{ color: activePalette.secondary }} />
            </div>
            <h3 className="font-display text-lg font-bold" style={{ color: activePalette.primary }}>
              Wallpaper &amp; Accent Palette
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Wallpaper Style */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Background Wallpaper Style
                </label>
                <div className="flex flex-wrap gap-2">
                  {(['solid', 'pattern', 'image'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, wallpaperType: mode }))}
                      className={`px-4 py-2.5 text-sm font-semibold rounded-xl border capitalize ${
                        form.wallpaperType === mode
                          ? 'text-white border-transparent'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                      style={
                        form.wallpaperType === mode
                          ? { backgroundColor: activePalette.primary }
                          : undefined
                      }
                    >
                      {mode === 'solid'
                        ? 'Solid Surface'
                        : mode === 'pattern'
                        ? 'Subtle Dot Grid'
                        : 'Custom Wallpaper Image'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Surface Color Swatches
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {WALLPAPER_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, wallpaperColor: sw.hex }))}
                      className={`px-3 py-2 rounded-xl border text-sm inline-flex items-center gap-2 ${
                        form.wallpaperColor.toLowerCase() === sw.hex.toLowerCase()
                          ? 'border-slate-900 font-bold bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  ))}
                  <input
                    type="color"
                    aria-label="Custom background hex color"
                    value={form.wallpaperColor}
                    onChange={(e) => setForm((p) => ({ ...p, wallpaperColor: e.target.value }))}
                    className="w-10 h-9 rounded-lg cursor-pointer border border-slate-300"
                  />
                </div>
              </div>

              {form.wallpaperType === 'image' && (
                <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-800">
                      Wallpaper Image Upload or URL
                    </span>
                    <label className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-4 h-4" style={{ color: activePalette.secondary }} />
                      <span>
                        {uploadingField === 'wallpaper' ? 'Uploading...' : 'Upload Wallpaper'}
                      </span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        disabled={uploadingField === 'wallpaper'}
                        onChange={(e) => handleImageUpload(e, 'wallpaper')}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={form.wallpaperImageUrl || ''}
                    onChange={(e) => setForm((p) => ({ ...p, wallpaperImageUrl: e.target.value }))}
                    placeholder="Paste image URL or upload a subtle texture..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
              )}

              {form.wallpaperType !== 'solid' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-800">Wallpaper Opacity</span>
                    <span className="font-mono-tabular text-slate-700 font-semibold">
                      {Math.round((form.wallpaperOpacity || 0.14) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.04}
                    max={0.4}
                    step={0.02}
                    value={form.wallpaperOpacity}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, wallpaperOpacity: Number(e.target.value) }))
                    }
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* Accent Color Theme */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800">
                Primary &amp; Accent Palette
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {(Object.keys(ACCENT_THEMES) as AccentTheme[]).map((key) => {
                  const theme = ACCENT_THEMES[key];
                  const selected = form.accentTheme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, accentTheme: key }))}
                      className={`p-4 rounded-xl border text-left space-y-2.5 transition-colors ${
                        selected ? 'border-slate-900 bg-slate-50 shadow-xs' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold" style={{ color: theme.primary }}>
                          {theme.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: theme.primary }}
                          />
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: theme.secondary }}
                          />
                        </div>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden flex">
                        <div className="w-2/3" style={{ backgroundColor: theme.primary }} />
                        <div className="w-1/3" style={{ backgroundColor: theme.secondary }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-7 py-3.5 text-base font-semibold text-white rounded-xl disabled:opacity-60 shadow-sm hover:opacity-95"
            style={heroGradient}
          >
            {saving ? 'Saving Design...' : 'Apply Website Design'}
          </button>
        </div>
      </form>
    </div>
  );
};
