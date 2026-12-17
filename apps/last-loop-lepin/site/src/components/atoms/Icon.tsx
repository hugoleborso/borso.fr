import type { ReactNode } from 'react';

export type IconName =
  | 'account'
  | 'archive'
  | 'arrow-right'
  | 'bell'
  | 'calendar'
  | 'chevron-left'
  | 'chevron-right'
  | 'copy'
  | 'layers'
  | 'live'
  | 'lock'
  | 'check-circle'
  | 'chat-bubble'
  | 'close'
  | 'course'
  | 'star'
  | 'search'
  | 'download'
  | 'plus'
  | 'share';

// @AssetSource https://claude.ai/artifact/NAHvkdxnmCgGxzgG7YJi6r own-work-approved-canvas
const COURSE_LOOP_PATH =
  'M35.3 8.2 37.0 4.5 36.6 3.3 37.4 3.1 36.7 6.0 40.3 6.7 44.3 9.5 46.5 11.7 47.0 13.7 48.9 15.8 48.9 17.4 45.7 21.5 46.5 26.2 45.1 29.1 45.7 32.6 44.0 39.8 44.5 41.4 44.0 47.1 42.6 54.0 41.1 57.2 34.1 60.1 31.3 59.9 28.4 57.2 22.6 59.7 20.1 59.4 17.2 61.0 15.0 55.9 16.9 57.7 18.0 57.7 22.1 54.9 25.4 51.3 25.0 50.3 23.0 50.8 25.1 49.2 27.9 48.5 27.3 44.7 30.2 40.3 29.5 39.8 25.9 41.4 27.2 38.6 27.6 34.0 31.7 26.4 33.7 25.6 37.0 20.8 36.3 19.2 34.4 18.0 34.9 15.8 34.4 12.5 35.5 11.1 35.8 8.5 35.2 8.7';
const COURSE_LOOP_TRANSFORM = 'scale(0.387) translate(-1 -1)';
const COURSE_LOOP_STROKE_WIDTH = 5.2;

const SHAPES_BY_NAME: Readonly<Record<IconName, ReactNode>> = {
  account: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-5 5-7 8-7s7 2 8 7" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="18" height="5" />
      <path d="M5 9v11h14V9M10 13h4" />
    </>
  ),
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
  'chevron-left': <path d="M15 5l-7 7 7 7" />,
  'chevron-right': <path d="M9 5l7 7-7 7" />,
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" />
      <path d="M16 8V4H4v12h4" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3 3 8l9 5 9-5Z" />
      <path d="M3 12.5l9 5 9-5M3 17l9 5 9-5" />
    </>
  ),
  live: (
    <>
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4" />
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
  course: (
    <path
      d={COURSE_LOOP_PATH}
      transform={COURSE_LOOP_TRANSFORM}
      strokeWidth={COURSE_LOOP_STROKE_WIDTH}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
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
