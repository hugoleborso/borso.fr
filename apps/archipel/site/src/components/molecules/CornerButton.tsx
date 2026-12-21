import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';

interface CornerButtonProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly tone: 'go' | 'wait';
  readonly clock: string | null;
  readonly onPress?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function CornerButton({ concept, label, tone, clock, onPress }: CornerButtonProps) {
  return (
    <span className="flex flex-col items-center gap-1">
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={onPress}
        disabled={onPress === undefined}
        data-corner={concept}
        className={clsx(
          'pressable border-gold flex h-16 w-16 items-center justify-center rounded-full border-4',
          tone === 'go'
            ? 'bg-yes text-on-dark shadow-button-go'
            : 'bg-parchment-light text-ink shadow-panel',
        )}
      >
        <GameIcon concept={concept} size={30} />
      </button>
      {clock === null ? null : (
        <span className="bg-gold text-gold-ink rounded-chip px-1.5 text-sm leading-5">{clock}</span>
      )}
    </span>
  );
}
