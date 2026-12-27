import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { WeatherDot } from '../atoms/WeatherDot';

export interface FocusChipProps {
  readonly title: string;
  readonly weatherWords: string | null;
  readonly dotClassName: string;
  readonly isBeyondRecommended: boolean;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function FocusChip({
  title,
  weatherWords,
  dotClassName,
  isBeyondRecommended,
  onOpen,
}: FocusChipProps): JSX.Element {
  return (
    <li className="min-w-0 max-w-full">
      <button
        type="button"
        onClick={onOpen}
        className={composeClassName(
          'relative flex items-center gap-1.5 max-w-full min-h-8 px-3 py-1 rounded-full after:absolute after:inset-x-0 after:-inset-y-1.5 border border-line bg-surface text-left text-body-sm font-bold text-ink cursor-pointer',
          isBeyondRecommended && 'border-dashed',
        )}
      >
        <WeatherDot fillClassName={dotClassName} />
        <span className="min-w-0 wrap-anywhere line-clamp-2" title={title}>
          {title}
        </span>
        {weatherWords === null ? null : <span className="sr-only">{`, ${weatherWords}`}</span>}
      </button>
    </li>
  );
}
