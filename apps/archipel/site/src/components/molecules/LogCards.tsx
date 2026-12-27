import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import type { GainedCard } from '@site/lib/log-entries.core';
import { countDrawnCopies } from '@site/lib/log-line.core';
import { clsx } from 'clsx';

interface LogCardsProps {
  readonly cards: readonly GainedCard[];
  readonly isSmall?: boolean;
  readonly isCounted?: boolean;
}

const ICON_SIZE = 16;

// @FollowsBlueprint molecule-presentational
export function LogCards({ cards, isSmall = false, isCounted = false }: LogCardsProps) {
  return cards.map(({ card, count }) => {
    const copies = isCounted ? 1 : countDrawnCopies(count);
    return (
      <span
        key={card}
        className={clsx(
          'inline-flex shrink-0 items-center',
          isSmall ? 'gap-[0.1em]' : 'gap-[0.23em]',
        )}
        data-card={card}
      >
        {Array.from({ length: copies }, (_, copy) => (
          <CardFace key={copy} colour={card} className="size-[1em]">
            <GameIcon
              concept={selectCardConcept(card)}
              size={ICON_SIZE}
              className={isSmall ? 'size-[0.65em]' : 'size-[0.615em]'}
            />
          </CardFace>
        ))}
        <span className={copies === count ? 'sr-only' : 'text-[min(1em,0.875rem)] leading-none'}>
          {count}
        </span>
      </span>
    );
  });
}
