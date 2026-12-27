import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PriceCard } from '@site/components/atoms/PriceCard';
import { isFigureConcept } from '@site/components/atoms/figure-icons.core';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import type { PriceCardState } from '@site/lib/missing-cards.core';
import { clsx } from 'clsx';

interface BuildRowProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly price: readonly PriceCardState[];
  readonly name: string;
  readonly label: string;
  readonly left: number | null;
  readonly isAvailable: boolean;
  readonly isChosen: boolean;
  readonly isPlanning: boolean;
  readonly onPress: () => void;
}

const PIECE_SIZE = 40;
const SYMBOL_SIZE = 32;
const PRICE_ICON_SIZE = 16;

function selectFaceClass({ isAvailable, isChosen, isPlanning }: BuildRowProps): string {
  if (!isAvailable) return 'bg-pale border-transparent';
  if (isChosen) return clsx('bg-highlight border-ink', { 'border-dashed': isPlanning });
  return isPlanning ? 'bg-panel border-hairline border-dashed' : 'bg-panel border-sun';
}

// @FollowsBlueprint molecule-presentational
export function BuildRow(props: BuildRowProps) {
  const { concept, colour, price, name, label, left, isAvailable, isChosen, isPlanning } = props;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isChosen}
      disabled={!isAvailable}
      data-build
      data-planning={isPlanning}
      onClick={props.onPress}
      className={clsx(
        'pressable focus-ring rounded-tile @container flex h-12 max-h-full w-full min-w-0 shrink-0 items-center gap-2 border-[2.5px] px-2 text-left',
        selectFaceClass(props),
      )}
    >
      <span className="flex w-10 shrink-0 justify-center">
        <ConceptIcon
          concept={concept}
          colour={colour}
          size={isFigureConcept(concept) ? PIECE_SIZE : SYMBOL_SIZE}
          className={clsx({ 'opacity-80': !isAvailable })}
        />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5 leading-5">
        <span className="min-w-0 text-base font-semibold">{name}</span>
        {left === null ? null : (
          <span className="text-ink-soft text-sm" data-left>
            {left}
          </span>
        )}
      </span>
      <span className="flex shrink-0 gap-1">
        {price.map(({ card, isHeld }, index) => (
          <PriceCard key={index} card={card} isHeld={isHeld}>
            <GameIcon concept={`resource.${card}`} size={PRICE_ICON_SIZE} className="size-3/5" />
          </PriceCard>
        ))}
      </span>
    </button>
  );
}
