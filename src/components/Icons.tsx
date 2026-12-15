import React from 'react';

interface IconProps {
  size?: number;
}

export const JilidMark: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="4" y="4" width="5" height="24" rx="1.5" fill="var(--accent)" />
    <path
      d="M11 4H25C26.1046 4 27 4.89543 27 6V26C27 27.1046 26.1046 28 25 28H11V4Z"
      fill="var(--bg-surface)"
      stroke="currentColor"
      strokeWidth="2"
    />
    <line x1="15" y1="11" x2="23" y2="11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <line x1="15" y1="16" x2="23" y2="16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    <line x1="15" y1="21" x2="20" y2="21" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const GoogleMark: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M21.8 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.48Z"
      fill="#4285F4"
    />
    <path
      d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A10 10 0 0 0 12 22Z"
      fill="#34A853"
    />
    <path
      d="M6.3 13.74A6 6 0 0 1 5.99 12c0-.6.11-1.19.31-1.74V7.62H2.89A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.38l3.23-2.64Z"
      fill="#FBBC05"
    />
    <path
      d="M12 6.06c1.5 0 2.84.52 3.9 1.52l2.92-2.92C17.05 3 14.75 2 12 2A10 10 0 0 0 2.89 7.62l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2Z"
      fill="#EA4335"
    />
  </svg>
);

export const MenuIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 6H20M4 12H20M4 18H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
    <path d="M16 16L20.5 20.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4 10.5L12 4L20 10.5V19.5C20 20.0523 19.5523 20.5 19 20.5H5C4.44772 20.5 4 20.0523 4 19.5V10.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M9.5 20.5V14.5H14.5V20.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const DocIcon: React.FC<IconProps> = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6 3H15L19 7V21H6V3Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M9 12H16M9 16H14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const TableIcon: React.FC<IconProps> = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M3 10H21M10 10V20" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const TemplateIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="4" width="8" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect x="13" y="4" width="8" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect x="3" y="13" width="18" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const GraphIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="6" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="18" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="12" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8.2 8.2L10.6 15.8M15.8 8.2L13.4 15.8M8.5 7H15.5" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

export const TimerIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="13" r="7.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M12 9.5V13.5L14.8 15M9.5 3H14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const CardsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="6" y="6" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M4 16V5C4 4.44772 4.44772 4 5 4H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const CaptureIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 20H8L19 9L15 5L4 16V20Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8 11V7A4 4 0 0 1 16 7V11" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const SyncIcon: React.FC<IconProps> = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20 11A8 8 0 0 0 6.3 5.3L4 7.5M4 13A8 8 0 0 0 17.7 18.7L20 16.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path d="M4 3V7.5H8.5M20 21V16.5H15.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const SunMoonIcon: React.FC<{ dark: boolean; size?: number }> = ({ dark, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {dark ? (
      <path
        d="M12 4V2M12 22V20M4 12H2M22 12H20M6.3 6.3L4.9 4.9M19.1 19.1L17.7 17.7M17.7 6.3L19.1 4.9M4.9 19.1L6.3 17.7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    ) : null}
    <circle
      cx="12"
      cy="12"
      r={dark ? 4.5 : 6.5}
      stroke="currentColor"
      strokeWidth="1.8"
      fill={dark ? 'none' : 'currentColor'}
      fillOpacity={dark ? 0 : 0.15}
    />
  </svg>
);

export const InspectorIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M15 4V20" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 7H20M9 7V4H15V7M7 7L8 20H16L17 7" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const BellIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M6 10A6 6 0 0 1 18 10V15L20 17H4L6 15V10Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M10 20H14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const UpdateIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 4V15M12 15L8 11M12 15L16 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5 18H19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const UserProfileIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="8" r="3.8" stroke="currentColor" strokeWidth="1.8" />
    <path d="M4.5 20C5.4 16.5 8.3 14.5 12 14.5C15.7 14.5 18.6 16.5 19.5 20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const FriendsIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="9" cy="8.5" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    <path d="M3 19.5C3.8 16.4 6.2 14.8 9 14.8C11.8 14.8 14.2 16.4 15 19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="16.8" cy="9.2" r="2.4" stroke="currentColor" strokeWidth="1.7" />
    <path d="M16 14.8C18.4 15.1 20.2 16.6 21 19.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M12 2.8V5M12 19V21.2M4.9 4.9L6.5 6.5M17.5 17.5L19.1 19.1M2.8 12H5M19 12H21.2M4.9 19.1L6.5 17.5M17.5 6.5L19.1 4.9"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const ChatIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 5.5H20V16.5H8.5L4 20V5.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const ShareIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="18" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="18" cy="18.5" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M8.3 10.8L15.7 6.7M8.3 13.2L15.7 17.3" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const CommentIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 6C4 4.9 4.9 4 6 4H18C19.1 4 20 4.9 20 6V15C20 16.1 19.1 17 18 17H9L5 20V17H6C4.9 17 4 16.1 4 15V6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

export const HistoryIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 12A8 8 0 1 0 6.5 6.2L4 8.5M4 4V8.5H8.5M12 7.5V12.5L15 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GlobeIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
    <ellipse cx="12" cy="12" rx="4" ry="8.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M3.8 12H20.2" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

export const EmbedIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M8.5 8L4 12L8.5 16M15.5 8L20 12L15.5 16M13 6L11 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MicIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="9" y="3.5" width="6" height="10.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
    <path d="M5.5 11.5A6.5 6.5 0 0 0 18.5 11.5M12 18V21M9 21H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
