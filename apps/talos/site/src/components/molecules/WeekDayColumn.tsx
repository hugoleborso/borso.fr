import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';

export interface WeekDayColumnProps {
  readonly letter: string;
  readonly dayNumber: string;
  readonly fillRatio: number;
  readonly fillClassName: string;
  readonly hoursLabel: string;
  readonly sportLabel: string | null;
  readonly isToday: boolean;
  readonly accessibleName: string;
  readonly onOpen: () => void;
}

const PERCENT = 100;

// @FollowsBlueprint molecule-presentational
export function WeekDayColumn({
  letter,
  dayNumber,
  fillRatio,
  fillClassName,
  hoursLabel,
  sportLabel,
  isToday,
  accessibleName,
  onOpen,
}: WeekDayColumnProps): JSX.Element {
  return (
    <button
      type="button"
      aria-label={accessibleName}
      onClick={onOpen}
      className={composeClassName(
        'flex flex-col items-center gap-0.5 min-w-0 py-1 rounded-md border cursor-pointer',
        isToday ? 'border-line-strong bg-surface' : 'border-transparent bg-transparent',
      )}
    >
      <span aria-hidden="true" className="text-caption text-ink-muted">
        {letter}
      </span>
      <span aria-hidden="true" className="text-body-sm font-bold text-ink">
        {dayNumber}
      </span>
      <span
        aria-hidden="true"
        className="flex items-end w-3.5 h-10 rounded-sm bg-sunk overflow-hidden"
      >
        <span
          data-load-bar=""
          className={composeClassName('block w-full', fillClassName)}
          style={{ height: `${String(fillRatio * PERCENT)}%` }}
        />
      </span>
      <span aria-hidden="true" className="font-mono text-mono-sm text-ink-muted whitespace-nowrap">
        {hoursLabel}
      </span>
      <span aria-hidden="true" className="h-4 text-label text-success">
        {sportLabel}
      </span>
    </button>
  );
}
