import React from 'react';
import { AccentTheme, SiteDesignConfig } from '../types';

export interface AccentPalette {
  id: AccentTheme;
  label: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  gradientEnd: string;
  tintBg: string;
  tintBorder: string;
  softSurface: string;
  badgeText: string;
  warmAccent: string;
}

export const ACCENT_THEMES: Record<AccentTheme, AccentPalette> = {
  navy: {
    id: 'navy',
    label: 'Royal Navy & Azure',
    primary: '#122B56',
    primaryHover: '#1B3E7A',
    secondary: '#0284C7',
    gradientEnd: '#0369A1',
    tintBg: '#E6F2FF',
    tintBorder: '#93C5FD',
    softSurface: '#F3F8FF',
    badgeText: '#BAE6FD',
    warmAccent: '#D97706',
  },
  ocean: {
    id: 'ocean',
    label: 'Vibrant Coastal Teal',
    primary: '#0B4A6F',
    primaryHover: '#116394',
    secondary: '#0891B2',
    gradientEnd: '#0E7490',
    tintBg: '#E0F7FA',
    tintBorder: '#67E8F9',
    softSurface: '#EFFAFC',
    badgeText: '#A5F3FC',
    warmAccent: '#EA580C',
  },
  emerald: {
    id: 'emerald',
    label: 'Botanical Emerald',
    primary: '#0D4E3B',
    primaryHover: '#136A51',
    secondary: '#059669',
    gradientEnd: '#047857',
    tintBg: '#E6FBF2',
    tintBorder: '#6EE7B7',
    softSurface: '#F1FCF7',
    badgeText: '#A7F3D0',
    warmAccent: '#D97706',
  },
  indigo: {
    id: 'indigo',
    label: 'Sapphire Indigo',
    primary: '#2B256D',
    primaryHover: '#3C3494',
    secondary: '#4F46E5',
    gradientEnd: '#4338CA',
    tintBg: '#EAEBFF',
    tintBorder: '#A5B4FC',
    softSurface: '#F4F4FF',
    badgeText: '#C7D2FE',
    warmAccent: '#E11D48',
  },
};

export const DEFAULT_SITE_DESIGN: SiteDesignConfig = {
  siteTitle: "Ms. Hung's English Class",
  siteTagline: 'Flipped ESL Studio',
  heroKicker: 'Flipped Classroom ESL & EFL Learning Hub',
  heroHeadline: 'Prepare before class, practice deeply after class.',
  heroSubheading:
    'Study multimedia materials before lessons, then practice speaking and writing with AI-assisted teacher coaching.',
  preClassSubheading: 'PRE-CLASS: Get Ready Before Class',
  postClassSubheading: 'POST-CLASS: Practise and Improve',
  heroImageUrl: '/src/assets/images/hero_classroom_banner_1795750051047.jpg',
  teacherAvatarUrl: '/src/assets/images/ms_hung_avatar_1795750050453.jpg',
  wallpaperType: 'solid',
  wallpaperColor: '#F2F7FF',
  wallpaperImageUrl: '',
  wallpaperOpacity: 0.14,
  accentTheme: 'navy',
  updatedAt: '',
};

export const PRESET_HERO_IMAGES = [
  {
    label: 'Sunlit Study Room',
    url: '/src/assets/images/hero_classroom_banner_1795750051047.jpg',
  },
  {
    label: 'Speaking Studio',
    url: '/src/assets/images/lesson_speaking_cover_1795750050949.jpg',
  },
  {
    label: 'Academic Writing Desk',
    url: '/src/assets/images/lesson_writing_cover_1795750052183.jpg',
  },
];

export const PRESET_TEACHER_AVATARS = [
  {
    label: 'Ms. Hung Portrait',
    url: '/src/assets/images/ms_hung_avatar_1795750050453.jpg',
  },
  {
    label: 'Classroom Studio',
    url: '/src/assets/images/hero_classroom_banner_1795750051047.jpg',
  },
];

export const WALLPAPER_SWATCHES = [
  { label: 'Sky Mist', hex: '#F2F7FF' },
  { label: 'Sunlit Cream', hex: '#FAF7F0' },
  { label: 'Warm Linen', hex: '#F6F1E7' },
  { label: 'Mint Meadow', hex: '#EEF8F4' },
  { label: 'Soft Periwinkle', hex: '#F3F4FF' },
  { label: 'Crisp Slate', hex: '#F6F9FC' },
];

export function getAccentPalette(design?: SiteDesignConfig): AccentPalette {
  const key = design?.accentTheme || 'navy';
  return ACCENT_THEMES[key] || ACCENT_THEMES.navy;
}

export function getHeroGradientStyle(palette: AccentPalette): React.CSSProperties {
  return {
    background: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.gradientEnd} 100%)`,
  };
}

export function getWallpaperWrapperStyle(design?: SiteDesignConfig): React.CSSProperties {
  const cfg = design || DEFAULT_SITE_DESIGN;
  const baseColor = cfg.wallpaperColor || '#F2F7FF';

  if (cfg.wallpaperType === 'pattern') {
    const dotAlpha = Math.min(0.24, Math.max(0.06, cfg.wallpaperOpacity || 0.12));
    return {
      backgroundColor: baseColor,
      backgroundImage: `radial-gradient(rgba(18, 43, 86, ${dotAlpha}) 1.25px, transparent 1.25px)`,
      backgroundSize: '22px 22px',
    };
  }

  return {
    backgroundColor: baseColor,
  };
}

export function getWallpaperImageOverlayStyle(design?: SiteDesignConfig): React.CSSProperties | null {
  if (!design || design.wallpaperType !== 'image' || !design.wallpaperImageUrl) {
    return null;
  }
  return {
    backgroundImage: `url("${design.wallpaperImageUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    opacity: Math.min(0.4, Math.max(0.04, design.wallpaperOpacity || 0.14)),
  };
}
