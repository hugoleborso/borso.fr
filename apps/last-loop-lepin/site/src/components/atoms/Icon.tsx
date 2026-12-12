import type { ReactNode } from 'react';

export type IconName =
  | 'arrow-right'
  | 'bell'
  | 'calendar'
  | 'copy'
  | 'lock'
  | 'check-circle'
  | 'chat-bubble'
  | 'close'
  | 'star'
  | 'search'
  | 'download'
  | 'plus'
  | 'share';

// @AssetSource https://claude.ai/artifact/NAHvkdxnmCgGxzgG7YJi6r own-work-approved-canvas
const SHAPES_BY_NAME: Readonly<Record<IconName, ReactNode>> = {
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  bell: (
    <>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" />
      <path d="M16 8V4H4v12h4" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  'check-circle': (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M7 12.5l3.2 3.2L17 9" />
    </>
  ),
  'chat-bubble': <path d="M4 20l1.4-4.2A8 8 0 1 1 8.2 18.6Z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  download: <path d="M12 4v12M6 10l6 6 6-6M4 20h16" />,
  plus: <path d="M12 5v14M5 12h14" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8" />,
};

const DEFAULT_ICON_SIZE = 20;

interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly isFilled?: boolean;
}

// @FollowsBlueprint atom-plain
export function Icon({ name, size = DEFAULT_ICON_SIZE, isFilled = false }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={isFilled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      {SHAPES_BY_NAME[name]}
    </svg>
  );
}
