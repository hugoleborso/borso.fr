import type { HandCardCounts } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import { listShownCards } from '@site/lib/log-entries.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface MiniCardsProps {
  readonly cards: HandCardCounts;
  readonly isInParentFlow?: boolean;
  readonly denseLead?: ReactNode;
}

const OWN_FLOW_CLASS = 'inline-flex flex-wrap items-center gap-0.5';

// @FollowsBlueprint molecule-presentational
export function MiniCards({ cards, isInParentFlow = false, denseLead = null }: MiniCardsProps) {
  const isDense = denseLead !== null;
  return (
    <span
      className={clsx(isInParentFlow ? 'contents' : OWN_FLOW_CLASS, isDense && 'dense:contents')}
      data-testid="mini-cards"
    >
      {listShownCards(cards).map((shown, index) => (
        <span
          key={shown.card}
          className={clsx('inline-flex items-center gap-0.5', isDense && 'dense:gap-px')}
          data-card={shown.card}
        >
          {index === 0 ? denseLead : null}
          <CardFace
            colour={shown.card}
            className={clsx('h-5 w-4', isDense ? 'dense:h-3.5 dense:w-3.5' : 'cramped:h-4')}
          >
            <GameIcon concept={selectCardConcept(shown.card)} size={11} />
          </CardFace>
          {shown.isSeveral ? (
            <span
              className={clsx(
                'text-sm cramped:text-xs',
                isDense && 'dense:text-xs dense:leading-none',
              )}
            >
              {shown.count}
            </span>
          ) : null}
        </span>
      ))}
    </span>
  );
}
