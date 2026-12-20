import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { KindDot } from '../atoms/KindDot';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface LearningRowProps {
  readonly dateLabel: string;
  readonly destinationLabel: string;
  readonly colorVariable: string;
  readonly fix: string;
  readonly whatHappened: string;
  readonly effect?: string;
  readonly accessibleName: string;
  readonly trailing?: string;
  readonly onOpen: () => void;
  readonly onLongPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function LearningRow({
  dateLabel,
  destinationLabel,
  colorVariable,
  fix,
  whatHappened,
  effect,
  accessibleName,
  trailing,
  onOpen,
  onLongPress,
}: LearningRowProps): JSX.Element {
  const press = usePressGesture({ onLongPress });
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        {...press.handlers}
        aria-label={accessibleName}
        onClick={onOpen}
        className={composeClassName(
          'flex flex-col gap-1 w-full py-3 px-1 text-left bg-transparent border-0 cursor-pointer active:bg-sunk rounded-sm',
          PRESSABLE_CLASS_NAME,
        )}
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
        {effect === undefined ? null : (
          <span className="text-caption font-semibold text-patina">→ {effect}</span>
        )}
      </button>
    </li>
  );
}
