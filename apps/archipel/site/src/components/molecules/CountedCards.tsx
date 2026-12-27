import type { HandCardCounts } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { selectCardConcept } from '@site/lib/game-hand.core';
import { selectCardLabelKey } from '@site/lib/game-labels.core';
import { listShownCards } from '@site/lib/log-entries.core';
import { useTranslation } from 'react-i18next';

interface CountedCardsProps {
  readonly cards: HandCardCounts;
  readonly isCounted: boolean;
}

const COUNTED_ICON_SIZE = 21;
const PLAIN_ICON_SIZE = 16;

// @FollowsBlueprint molecule-presentational
export function CountedCards({ cards, isCounted }: CountedCardsProps) {
  const { t } = useTranslation('game');
  return listShownCards(cards).map(({ card, count }) => (
    <span
      key={card}
      role="img"
      aria-label={t('hand.card', { card: t(selectCardLabelKey(card)), count })}
      className="relative"
      data-card={card}
    >
      <CardFace colour={card} className={isCounted ? 'size-8.5' : 'size-6.5'}>
        <GameIcon
          concept={selectCardConcept(card)}
          size={isCounted ? COUNTED_ICON_SIZE : PLAIN_ICON_SIZE}
        />
      </CardFace>
      {isCounted ? (
        <span className="absolute -right-1.5 -bottom-1.5">
          <CountBadge value={count} />
        </span>
      ) : null}
    </span>
  ));
}
