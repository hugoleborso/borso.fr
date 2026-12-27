import { LongText } from './LongText';
import type { JSX } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface ProposalSwipeCardProps {
  readonly labelLine: string;
  readonly title: string;
  readonly reason: string;
  readonly hasChoices: boolean;
  readonly accessibleName: string;
  readonly refuseLabel: string;
  readonly isWriting: boolean;
  readonly onTap: () => void;
  readonly onSwipeLeft: () => void;
  readonly onLongPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ProposalSwipeCard({
  labelLine,
  title,
  reason,
  hasChoices,
  accessibleName,
  refuseLabel,
  isWriting,
  onTap,
  onSwipeLeft,
  onLongPress,
}: ProposalSwipeCardProps): JSX.Element {
  const press = usePressGesture({ onSwipeLeft, onLongPress });
  const isSwiping = press.swipeOffset < 0;
  return (
    <li className="relative overflow-x-clip rounded-lg">
      <span
        aria-hidden="true"
        className={composeClassName(
          'absolute inset-0 flex items-center justify-end gap-2 pr-4 rounded-lg bg-danger-soft text-danger text-body-sm font-semibold',
          isSwiping ? 'opacity-100' : 'opacity-0',
        )}
      >
        {refuseLabel}
        <Icon name="close" size={18} />
      </span>
      <div className="flex flex-col max-h-44">
        <LongText
          title={labelLine}
          whole={
            <>
              <p className="m-0 text-heading text-ink wrap-anywhere">{title}</p>
              <p className="mt-3 mb-0 text-reading text-ink">{reason}</p>
            </>
          }
          titleLine={
            <button
              type="button"
              {...press.handlers}
              aria-label={accessibleName}
              aria-disabled={isWriting}
              onClick={() => {
                if (!isWriting) onTap();
              }}
              style={{ transform: `translateX(${String(press.swipeOffset)}px)` }}
              className={composeClassName(
                'relative flex items-center gap-2 w-full min-h-13 p-4 text-left rounded-lg border border-line bg-surface shadow-1 font-[inherit] text-[inherit] cursor-pointer touch-pan-y',
                isSwiping ? '' : 'transition-transform duration-150',
                PRESSABLE_CLASS_NAME,
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-caption font-semibold text-patina">{labelLine}</span>
                <span className="block mt-0.5 text-body font-semibold text-ink">{title}</span>
                <span className="mt-1 text-body-sm text-ink-muted line-clamp-2">{reason}</span>
              </span>
              {hasChoices ? (
                <Icon name="chevron" size={18} className="shrink-0 text-ink-muted" />
              ) : null}
            </button>
          }
        />
      </div>
    </li>
  );
}
