import type { Resource } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import { type HandCardState, selectRemainingCount } from '@site/lib/game-hand.core';
import { selectResourceLabelKey } from '@site/lib/game-labels.core';
import { useTranslation } from 'react-i18next';

interface HandRowProps {
  readonly cards: readonly HandCardState[];
  readonly developmentCardCount: number;
  readonly onCardTap: (card: Resource) => void;
  readonly onOpenDevelopment: () => void;
}

// @FollowsBlueprint organism-presentational
export function HandRow({
  cards,
  developmentCardCount,
  onCardTap,
  onOpenDevelopment,
}: HandRowProps) {
  const { t } = useTranslation('game');
  return (
    <div className="flex shrink-0 items-end gap-1 pt-2">
      {cards.map((card) => {
        const remaining = selectRemainingCount(card.count, card.lifted);
        return (
          <ResourceCard
            key={card.card}
            card={card.card}
            label={t('hand.card', { card: t(selectResourceLabelKey(card.card)), count: remaining })}
            count={remaining}
            rate={card.rate}
            isDimmed={remaining === 0}
            isRaised={card.lifted > 0}
            onPress={() => onCardTap(card.card)}
          />
        );
      })}
      <button
        type="button"
        onClick={onOpenDevelopment}
        aria-label={t('development.title')}
        className="pressable relative flex min-w-0 flex-1 flex-col"
        data-testid="development-stack"
      >
        <CardFace colour="development" className="h-12 w-full">
          <GameIcon concept="development-card.year-of-plenty" size={24} className="text-on-dark" />
        </CardFace>
        <span className="absolute right-0 -bottom-1.5">
          <CountBadge value={developmentCardCount} />
        </span>
      </button>
    </div>
  );
}
