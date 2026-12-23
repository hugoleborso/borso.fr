import type { HandCardCounts } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import { listShownCards } from '@site/lib/log-entries.core';

interface MiniCardsProps {
  readonly cards: HandCardCounts;
  readonly isInParentFlow?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function MiniCards({ cards, isInParentFlow = false }: MiniCardsProps) {
  return (
    <span
      className={isInParentFlow ? 'contents' : 'inline-flex flex-wrap items-center gap-0.5'}
      data-testid="mini-cards"
    >
      {listShownCards(cards).map((shown) => (
        <span key={shown.card} className="inline-flex items-center gap-0.5" data-card={shown.card}>
          <CardFace colour={shown.card} className="h-5 w-4">
            <GameIcon concept={selectCardConcept(shown.card)} size={11} />
          </CardFace>
          {shown.isSeveral ? <span className="text-sm">{shown.count}</span> : null}
        </span>
      ))}
    </span>
  );
}
