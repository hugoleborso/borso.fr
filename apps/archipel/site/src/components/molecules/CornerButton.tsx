import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';

const ICON_SIZE = 30;
const TALLY_ICON_SIZE = 24;

interface CornerButtonProps {
  readonly concept: IconConcept;
  readonly label: string;
  readonly clock: ReactNode;
  readonly tally?: string | null;
  readonly onPress?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function CornerButton({ concept, label, clock, tally = null, onPress }: CornerButtonProps) {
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
          'pressable flex h-16 w-16 items-center justify-center rounded-full',
          onPress === undefined
            ? 'off-face'
            : 'border-gold bg-go-raised text-go-ink shadow-button-go border-4',
        )}
      >
        <span className="flex flex-col items-center leading-none">
          <GameIcon concept={concept} size={tally === null ? ICON_SIZE : TALLY_ICON_SIZE} />
          {tally === null ? null : (
            <span className="text-sm font-semibold" data-testid="corner-tally">
              {tally}
            </span>
          )}
        </span>
      </button>
      {clock === null ? null : (
        <span className="bg-gold text-gold-ink rounded-chip px-1.5 text-sm leading-5 font-semibold">
          {clock}
        </span>
      )}
    </span>
  );
}
