import React from 'react';

interface OpenPTLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const MARK_PATH =
  'M50 0C35 0 26 1 19 9Q7 22 20 44C5 59 6 80 18 93Q24 100 31 100H69Q76 100 82 93C94 80 95 59 80 44Q93 22 81 9C74 1 65 0 50 0ZM50 12.5C31 12.5 19 14 31 37Q50 28 69 37C81 14 69 12.5 50 12.5ZM33 58A3.8 3.8 0 0 1 40.6 58V66.4A3.8 3.8 0 0 1 33 66.4ZM54 62C58 55 67 55 71 62C72.6 65 68.5 67 66.7 64.6C64.6 61 60.4 61 58.3 64.6C56.5 67 52.4 65 54 62Z';

/**
 * Official openPT kettlebell-wink mark & wordmark.
 * Automatically switches between dark (#B2FA12 / #FAFAFA) and light (#090909) lockups.
 */
export const OpenPTLogo: React.FC<OpenPTLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = ''
}) => {
  if (!showWordmark) {
    const markHeight = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
    return (
      <div className={`inline-flex items-center justify-center select-none ${markHeight} ${className}`}>
        <svg viewBox="8 0 84 100" className="h-full w-auto" aria-label="openPT">
          <path
            fillRule="evenodd"
            d={MARK_PATH}
            className="fill-[#090909] dark:fill-[#B2FA12]"
          />
        </svg>
      </div>
    );
  }

  const lockupHeight = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-11' : 'h-9';

  return (
    <div className={`inline-flex items-center select-none ${className}`}>
      <svg
        viewBox="6 -1 426 102"
        className={`${lockupHeight} w-auto`}
        aria-label="openPT"
      >
        <path
          fillRule="evenodd"
          d={MARK_PATH}
          className="fill-[#090909] dark:fill-[#B2FA12]"
        />
        <g fillRule="evenodd" className="fill-[#090909] dark:fill-[#FAFAFA]">
          <path d="M138 25a25 25 0 1 0 .01 0M138 36.5a13.5 13.5 0 1 0 .01 0" />
          <path d="M168 26h12v6C194 17 218 27 218 50S194 83 180 68V93H168ZM193 36.5a13.5 13.5 0 1 0 .01 0" />
          <path d="M269 54H234C236 67 251 68 256 60H269C261 84 222 79 222 50C222 17 273 15 269 54ZM234 45H257C255 32 237 32 234 45" />
          <path d="M275 26H287V32C298 19 321 24 321 45V74H309V47C309 32 287 33 287 48V74H275Z" />
          <path d="M328 11H355C384 11 384 53 355 53H344V74H328ZM344 24V40H353C365 40 365 24 353 24Z" />
          <path d="M379 11H428V25H412V74H395V25H379Z" />
        </g>
      </svg>
    </div>
  );
};
