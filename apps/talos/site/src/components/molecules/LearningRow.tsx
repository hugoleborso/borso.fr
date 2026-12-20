import type { JSX } from 'react';
import { KindDot } from '../atoms/KindDot';

export interface LearningRowProps {
  readonly dateLabel: string;
  readonly destinationLabel: string;
  readonly colorVariable: string;
  readonly fix: string;
  readonly whatHappened: string;
  readonly accessibleName: string;
  readonly trailing?: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function LearningRow({
  dateLabel,
  destinationLabel,
  colorVariable,
  fix,
  whatHappened,
  accessibleName,
  trailing,
  onOpen,
}: LearningRowProps): JSX.Element {
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-label={accessibleName}
        onClick={onOpen}
        className="flex flex-col gap-1 w-full py-3 px-1 text-left bg-transparent border-0 cursor-pointer active:bg-sunk rounded-sm"
      >
        <span className="flex items-center gap-2 text-caption text-ink-muted">
          <KindDot colorVariable={colorVariable} />
          <span className="font-semibold text-ink-soft">{destinationLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{dateLabel}</span>
          {trailing === undefined ? null : <span className="ml-auto">{trailing}</span>}
        </span>
        <span className="text-body-sm font-semibold text-ink">{fix}</span>
        <span className="text-body-sm text-ink-muted line-clamp-2">{whatHappened}</span>
      </button>
    </li>
  );
}
