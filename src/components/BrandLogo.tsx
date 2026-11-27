import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  title?: string;
  tagline?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  title = "Ms. Hung's English Class",
  tagline = 'Flipped ESL Studio',
  primaryColor = '#122B56',
  secondaryColor = '#0284C7',
  accentColor = '#BAE6FD',
}) => {
  return (
    <div className="flex items-center gap-3.5 shrink-0">
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center shadow-sm shrink-0"
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
        }}
      >
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          {/* Open book base */}
          <path
            d="M3 6.5C3 5.67 3.67 5 4.5 5H9.5C10.88 5 12 6.12 12 7.5V19C12 17.9 11.1 17 10 17H4.5C3.67 17 3 16.33 3 15.5V6.5Z"
            stroke={accentColor}
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 6.5C21 5.67 20.33 5 19.5 5H14.5C13.12 5 12 6.12 12 7.5V19C12 17.9 12.9 17 14 17H19.5C20.33 17 21 16.33 21 15.5V6.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Speech bubble accent above book */}
          <path
            d="M9 2.75H15C15.69 2.75 16.25 3.31 16.25 4V5.25"
            stroke={accentColor}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <span
            className="font-display font-bold text-lg tracking-tight block whitespace-nowrap truncate max-w-[205px]"
            style={{ color: primaryColor }}
          >
            {title}
          </span>
          <span className="text-sm font-medium text-slate-600 block whitespace-nowrap truncate max-w-[205px]">
            {tagline}
          </span>
        </div>
      )}
    </div>
  );
};
