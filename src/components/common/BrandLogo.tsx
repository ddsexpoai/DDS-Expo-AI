import React, { useId } from 'react';

export type BrandLogoVariant = 'primary' | 'compact' | 'white' | 'dark' | 'mono' | 'favicon';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  className?: string;
  height?: number;
  title?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'primary',
  className = '',
  height,
  title = 'DDS Expo AI',
}) => {
  const uid = useId().replace(/:/g, '');

  if (variant === 'favicon') {
    const h = height ?? 36;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={h}
        height={h}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 ${className}`}
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id={`fav-${uid}`} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4C1D95" />
            <stop offset="55%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="14" fill={`url(#fav-${uid})`} />
        <circle cx="17.5" cy="24" r="9.5" fill="#4C1D95" stroke="#DDD6FE" strokeWidth="2.2" />
        <path
          d="M14.2 19.6H17.3C19.8 19.6 21.3 21.2 21.3 24C21.3 26.8 19.8 28.4 17.3 28.4H14.2V19.6ZM16.1 21.3V26.7H17.2C18.6 26.7 19.4 25.7 19.4 24C19.4 22.3 18.6 21.3 17.2 21.3H16.1Z"
          fill="#FFFFFF"
        />
        <circle cx="32" cy="24" r="10.2" fill="#FFFFFF" />
        <path
          d="M28.5 19.3H31.8C34.5 19.3 36.1 21 36.1 24C36.1 27 34.5 28.7 31.8 28.7H28.5V19.3ZM30.5 21.1V26.9H31.7C33.2 26.9 34.1 25.8 34.1 24C34.1 22.2 33.2 21.1 31.7 21.1H30.5Z"
          fill="#4C1D95"
        />
        <circle cx="46.5" cy="24" r="9.5" fill="#4C1D95" stroke="#DDD6FE" strokeWidth="2.2" />
        <path
          d="M46.6 28.5C44.5 28.5 43.1 27.6 42.9 26H44.8C45 26.7 45.7 27.1 46.6 27.1C47.5 27.1 48.1 26.7 48.1 26.1C48.1 25.5 47.6 25.2 46.4 24.9L45.6 24.7C44 24.3 43.1 23.5 43.1 22C43.1 20.4 44.5 19.4 46.5 19.4C48.4 19.4 49.7 20.3 49.9 21.8H48C47.8 21.1 47.2 20.8 46.4 20.8C45.6 20.8 45 21.2 45 21.7C45 22.3 45.5 22.6 46.7 22.9L47.5 23.1C49.2 23.5 50.1 24.3 50.1 25.9C50.1 27.5 48.7 28.5 46.6 28.5Z"
          fill="#FFFFFF"
        />
        <rect x="16" y="40" width="32" height="14" rx="4" fill="#FFFFFF" fillOpacity="0.16" stroke="#DDD6FE" strokeOpacity="0.45" strokeWidth="1" />
        <path
          d="M24.2 50L27.1 42.5H29.1L32 50H30.1L29.5 48.4H26.6L26 50H24.2ZM27.1 46.9H29L28.1 44.4L27.1 46.9ZM34.5 50V42.5H36.5V50H34.5Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (variant === 'compact') {
    const h = height ?? 34;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={Math.round(h * 2)}
        height={h}
        viewBox="0 0 112 56"
        fill="none"
        className={`shrink-0 ${className}`}
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id={`cmp-${uid}`} x1="8" y1="6" x2="104" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="16" fill="#4C1D95" stroke="#DDD6FE" strokeWidth="2.6" />
        <path
          d="M18 16.5H23.1C27.2 16.5 29.8 19.3 29.8 24C29.8 28.7 27.2 31.5 23.1 31.5H18V16.5ZM21.2 19.4V28.6H22.9C25.2 28.6 26.5 26.9 26.5 24C26.5 21.1 25.2 19.4 22.9 19.4H21.2Z"
          fill="#FFFFFF"
        />
        <circle cx="52" cy="24" r="17" fill="#FFFFFF" />
        <path
          d="M45.8 16.3H51.2C55.5 16.3 58.2 19.2 58.2 24C58.2 28.8 55.5 31.7 51.2 31.7H45.8V16.3ZM49.1 19.3V28.7H51C53.4 28.7 54.8 27 54.8 24C54.8 21 53.4 19.3 51 19.3H49.1Z"
          fill="#4C1D95"
        />
        <circle cx="80" cy="24" r="16" fill="#4C1D95" stroke="#DDD6FE" strokeWidth="2.6" />
        <path
          d="M80.3 31.8C76.6 31.8 74.1 30.2 73.7 27.3H77.1C77.5 28.5 78.6 29.2 80.3 29.2C81.9 29.2 83 28.5 83 27.5C83 26.4 82.2 25.9 80 25.4L78.4 25C75.5 24.3 74 22.9 74 20.3C74 17.5 76.5 15.8 80 15.8C83.3 15.8 85.7 17.4 86.1 20.1H82.7C82.4 18.9 81.4 18.3 79.9 18.3C78.4 18.3 77.4 18.9 77.4 19.9C77.4 20.9 78.2 21.4 80.4 21.9L81.9 22.3C84.9 23 86.4 24.4 86.4 27.2C86.4 30.1 83.9 31.8 80.3 31.8Z"
          fill="#FFFFFF"
        />
        <rect x="33" y="38" width="46" height="15" rx="4" fill={`url(#cmp-${uid})`} stroke="#DDD6FE" strokeWidth="1" />
        <path
          d="M47 49.4L50.4 41.2H52.8L56.2 49.4H53.8L53.1 47.6H50L49.3 49.4H47ZM50.5 45.8H52.6L51.6 43.1L50.5 45.8ZM59.5 49.4V41.2H61.8V49.4H59.5Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  const h = height ?? 36;
  const w = Math.round((h * 320) / 72);
  const isWhite = variant === 'white';
  const isDark = variant === 'dark';
  const isMono = variant === 'mono';

  const ringStroke = isWhite
    ? '#FFFFFF'
    : isMono
    ? '#1F1635'
    : isDark
    ? '#4C1D95'
    : `url(#ring-${uid})`;
  const ringBg = isWhite ? '#4C1D95' : '#FFFFFF';
  const outerLetter = isWhite ? '#FFFFFF' : isMono ? '#1F1635' : '#4C1D95';
  const centerCircleFill = isWhite
    ? '#FFFFFF'
    : isMono
    ? '#1F1635'
    : isDark
    ? '#4C1D95'
    : `url(#ring-${uid})`;
  const centerCircleStroke = isWhite ? '#4C1D95' : '#FFFFFF';
  const centerLetter = isWhite ? '#4C1D95' : '#FFFFFF';
  const wordmarkFill = isWhite
    ? '#FFFFFF'
    : isMono
    ? '#1F1635'
    : isDark
    ? '#4C1D95'
    : `url(#word-${uid})`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox="0 0 320 72"
      fill="none"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`ring-${uid}`} x1="6" y1="14" x2="96" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="55%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={`word-${uid}`} x1="106" y1="20" x2="242" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="55%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={`ai-${uid}`} x1="250" y1="22" x2="304" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>

      <circle cx="22" cy="36" r="16.5" fill={ringBg} stroke={ringStroke} strokeWidth="3" />
      <path
        d="M15.8 28.4H21.2C25.5 28.4 28.2 31.3 28.2 36C28.2 40.7 25.5 43.6 21.2 43.6H15.8V28.4ZM19.2 31.4V40.6H21C23.4 40.6 24.8 39 24.8 36C24.8 33 23.4 31.4 21 31.4H19.2Z"
        fill={outerLetter}
      />

      <circle cx="50" cy="36" r="17.5" fill={centerCircleFill} stroke={centerCircleStroke} strokeWidth="2.5" />
      <path
        d="M43.6 28.1H49.2C53.7 28.1 56.5 31.1 56.5 36C56.5 40.9 53.7 43.9 49.2 43.9H43.6V28.1ZM47.1 31.2V40.8H49C51.5 40.8 52.9 39.1 52.9 36C52.9 32.9 51.5 31.2 49 31.2H47.1Z"
        fill={centerLetter}
      />

      <circle cx="78" cy="36" r="16.5" fill={ringBg} stroke={ringStroke} strokeWidth="3" />
      <path
        d="M78.3 44C74.4 44 71.9 42.3 71.5 39.4H75C75.3 40.7 76.5 41.3 78.3 41.3C79.9 41.3 81 40.7 81 39.6C81 38.5 80.2 38 77.9 37.5L76.3 37.1C73.3 36.4 71.8 34.9 71.8 32.3C71.8 29.4 74.3 27.6 77.9 27.6C81.4 27.6 83.9 29.2 84.3 32H80.8C80.5 30.8 79.4 30.2 77.9 30.2C76.4 30.2 75.3 30.8 75.3 31.9C75.3 32.9 76.2 33.4 78.4 33.9L79.9 34.3C83.1 35 84.6 36.5 84.6 39.3C84.6 42.2 82.1 44 78.3 44Z"
        fill={outerLetter}
      />

      <path
        d="M121.5 49.5C113.6 49.5 108.2 44.3 108.2 36.3C108.2 28.4 113.6 23 121.3 23C128.7 23 133.8 28.1 133.8 35.9V37.9H114.1C114.7 42 117.5 44.4 121.7 44.4C124.9 44.4 127.2 43.1 128.4 40.9H133.7C132 46.3 127.5 49.5 121.5 49.5ZM114.2 33.5H128C127.4 29.8 124.8 27.8 121.3 27.8C117.6 27.8 115 29.9 114.2 33.5Z"
        fill={wordmarkFill}
      />
      <path
        d="M137.2 49L147.8 34.9L138.2 22.2H145.1L151.6 31.2L158.1 22.2H164.9L155.2 34.9L165.8 49H158.8L151.5 39L144.1 49H137.2Z"
        fill={wordmarkFill}
      />
      <path
        d="M170.2 49V22.2H182.4C189.2 22.2 193.4 25.8 193.4 31.7C193.4 37.6 189.2 41.2 182.4 41.2H176.4V49H170.2ZM176.4 27.4V36H181.7C185.2 36 187.2 34.4 187.2 31.7C187.2 29 185.2 27.4 181.7 27.4H176.4Z"
        fill={wordmarkFill}
      />
      <path
        d="M212.2 49.6C203.5 49.6 197.4 43.9 197.4 35.6C197.4 27.3 203.5 21.6 212.2 21.6C220.9 21.6 227 27.3 227 35.6C227 43.9 220.9 49.6 212.2 49.6ZM212.2 44C217.2 44 220.6 40.6 220.6 35.6C220.6 30.6 217.2 27.2 212.2 27.2C207.2 27.2 203.8 30.6 203.8 35.6C203.8 40.6 207.2 44 212.2 44Z"
        fill={wordmarkFill}
      />

      <line
        x1="239"
        y1="22"
        x2="239"
        y2="49"
        stroke={isWhite ? '#A78BFA' : isMono ? '#1F1635' : '#E9DDFB'}
        strokeOpacity={isWhite ? 0.55 : isMono ? 0.25 : 1}
        strokeWidth="2"
      />
      <rect
        x="250"
        y="22"
        width="54"
        height="27"
        rx="6"
        fill={isWhite ? 'rgba(255,255,255,0.16)' : isMono ? '#FFFFFF' : isDark ? '#4C1D95' : `url(#ai-${uid})`}
        stroke={isWhite ? 'rgba(221,214,254,0.55)' : isMono ? '#1F1635' : 'none'}
        strokeWidth={isWhite ? 1.5 : isMono ? 2 : 0}
      />
      <path
        d="M260.8 42.4L266.6 28.4H270.6L276.4 42.4H272.5L271.4 39.4H265.8L264.7 42.4H260.8ZM266.8 36.4H270.4L268.6 31.6L266.8 36.4ZM282.1 42.4V28.4H286V42.4H282.1Z"
        fill={isMono ? '#1F1635' : '#FFFFFF'}
      />
    </svg>
  );
};
