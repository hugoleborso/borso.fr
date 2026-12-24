import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import type { PlayerColour } from '@domain/game-settings.types';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';

const ICON_SIZES = { plain: 30, plainWide: 44, tally: 24, tallyWide: 34 } as const;

interface CornerButtonProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly label: string;
  readonly clock: ReactNode;
  readonly tally?: string | null;
  readonly isWide?: boolean;
  readonly onPress?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function CornerButton({
  concept,
  colour,
  label,
  clock,
  tally = null,
  isWide = false,
  onPress,
}: CornerButtonProps) {
  const plainSize = isWide ? ICON_SIZES.plainWide : ICON_SIZES.plain;
  const tallySize = isWide ? ICON_SIZES.tallyWide : ICON_SIZES.tally;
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
          'pressable flex h-16 w-16 items-center justify-center rounded-full lg:h-22 lg:w-22',
          onPress === undefined
            ? 'off-face'
            : 'border-gold bg-go-raised text-go-ink shadow-button-go border-4',
        )}
      >
        <span className="flex flex-col items-center leading-none">
          <ConceptIcon
            concept={concept}
            colour={colour}
            size={tally === null ? plainSize : tallySize}
          />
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
