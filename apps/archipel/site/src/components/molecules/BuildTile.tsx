import { clsx } from 'clsx';
import type { PlayerColour } from '@domain/game-settings.types';
import type { HandCardCounts } from '@domain/board/board.types';
import { RESOURCES } from '@domain/board/board.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PriceCard } from '@site/components/atoms/PriceCard';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';

interface BuildTileProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly cost: HandCardCounts;
  readonly label: string;
  readonly left: number | null;
  readonly isAvailable: boolean;
  readonly isChosen: boolean;
  readonly isPlanning?: boolean;
  readonly onPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function BuildTile({
  concept,
  colour,
  cost,
  label,
  left,
  isAvailable,
  isChosen,
  isPlanning = false,
  onPress,
}: BuildTileProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isChosen}
      disabled={!isAvailable}
      data-planning={isPlanning}
      onClick={onPress}
      className={clsx(
        'pressable focus-ring rounded-tile @container relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border py-1 off-face',
        isChosen ? 'on-panel bg-panel turn-glow' : 'bg-parchment shadow-raised',
        isPlanning ? 'border-2 border-dashed' : 'border-transparent',
        isPlanning && (isChosen ? 'border-ink' : 'border-hairline'),
      )}
    >
      <span className="flex items-center gap-1 text-base leading-5 @max-[4rem]:gap-0.5">
        <ConceptIcon
          concept={concept}
          colour={colour}
          size={22}
          className={clsx('lg:size-8', { 'opacity-55': !isAvailable })}
        />
        {left === null ? null : (
          <span className="lg:@max-[3.375rem]:corner-count" data-left>
            {left}
          </span>
        )}
      </span>
      <span className="flex flex-wrap items-center justify-center gap-px">
        {RESOURCES.flatMap((resource) =>
          Array.from({ length: cost[resource] ?? 0 }, (_, index) => (
            <PriceCard key={`${resource}-${index}`} ink={resource}>
              <GameIcon concept={`resource.${resource}`} size={12} className="size-price-icon" />
            </PriceCard>
          )),
        )}
      </span>
    </button>
  );
}
