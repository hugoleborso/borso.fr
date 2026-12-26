import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import type { GainedCard } from '@site/lib/log-entries.core';
import { countDrawnCopies } from '@site/lib/log-line.core';
import { clsx } from 'clsx';

interface LogCardsProps {
  readonly cards: readonly GainedCard[];
  readonly isSmall?: boolean;
}

const ICON_SIZE = 16;
const SMALL_ICON_SIZE = 13;

// @FollowsBlueprint molecule-presentational
export function LogCards({ cards, isSmall = false }: LogCardsProps) {
  return cards.map(({ card, count }) => {
    const copies = countDrawnCopies(count);
    return (
      <span
        key={card}
        className={clsx('inline-flex shrink-0 items-center', isSmall ? 'gap-0.5' : 'gap-1.5')}
        data-card={card}
      >
        {Array.from({ length: copies }, (_, copy) => (
          <CardFace key={copy} colour={card} className={isSmall ? 'size-5' : 'size-6.5'}>
            <GameIcon
              concept={selectCardConcept(card)}
              size={isSmall ? SMALL_ICON_SIZE : ICON_SIZE}
            />
          </CardFace>
        ))}
        <span className={copies === count ? 'sr-only' : 'text-sm leading-5'}>{count}</span>
      </span>
    );
  });
}
