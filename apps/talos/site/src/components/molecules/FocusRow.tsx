import type { JSX } from 'react';
import { Icon } from '../atoms/Icon';
import { WeatherDot } from '../atoms/WeatherDot';

export interface FocusRowProps {
  readonly title: string;
  readonly weatherWords: string | null;
  readonly dotClassName: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function FocusRow({
  title,
  weatherWords,
  dotClassName,
  onOpen,
}: FocusRowProps): JSX.Element {
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex items-center gap-2 w-full min-h-11 px-3 text-left bg-transparent border-0 cursor-pointer"
      >
        <WeatherDot fillClassName={dotClassName} />
        <span className="min-w-0 flex-1 text-body-sm font-semibold text-ink truncate">{title}</span>
        {weatherWords === null ? null : (
          <span className="text-caption text-ink-muted whitespace-nowrap">{weatherWords}</span>
        )}
        <Icon name="chevron" size={16} className="text-ink-muted" />
      </button>
    </li>
  );
}
