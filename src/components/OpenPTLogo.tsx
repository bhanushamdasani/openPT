import React from 'react';

interface OpenPTLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

/**
 * Clean, geometric openPT mark & wordmark.
 * Obsidian + Volt (#C6FF00) + Cyan (#00F0FF) telemetry aesthetic.
 */
export const OpenPTLogo: React.FC<OpenPTLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = ''
}) => {
  const iconDim =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-12 h-12 rounded-xl' : 'w-9 h-9 rounded-xl';
  const wordmarkSize =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`shrink-0 overflow-hidden border border-[var(--border)] bg-[#0A0B0E] ${iconDim}`}
      >
        <svg
          viewBox="0 0 512 512"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
          aria-hidden="true"
        >
          <rect width="512" height="512" rx="116" fill="#0A0B0E" />
          <path
            d="M344 176 A118 118 0 1 0 368 292"
            stroke="#F4F5F7"
            strokeWidth="44"
            strokeLinecap="round"
          />
          <path
            d="M236 276 L316 144 H378 L298 276 H364 L260 392 L286 308 H222 Z"
            fill="#C6FF00"
          />
          <circle cx="384" cy="340" r="20" fill="#00F0FF" />
        </svg>
      </div>

      {showWordmark && (
        <span className={`font-display font-bold tracking-[-0.03em] text-[var(--text)] ${wordmarkSize}`}>
          open<span className="font-extrabold tracking-[0.02em] text-[var(--accent-text)]">PT</span>
        </span>
      )}
    </div>
  );
};
