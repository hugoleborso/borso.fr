import type { HandCard } from '@domain/board/board.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import {
  type CardStack,
  type HandCardState,
  isStackEmpty,
  selectRemainingCount,
} from '@site/lib/game-hand.core';
import { selectCardLabelKey, selectStackLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface HandRowProps {
  readonly cards: readonly HandCardState[];
  readonly stack: CardStack;
  readonly isLit: boolean;
  readonly onCardTap: (card: HandCard) => void;
  readonly onOpenStack: () => void;
}

const STACK_ICONS = {
  development: 'development-card.year-of-plenty',
  progress: 'action.play-progress-card',
} as const;

// @FollowsBlueprint organism-presentational
export function HandRow({ cards, stack, isLit, onCardTap, onOpenStack }: HandRowProps) {
  const { t } = useTranslation('game');
  const isEmpty = isStackEmpty(stack);
  return (
    <div
      className={clsx('flex shrink-0 items-end gap-1 pt-2', { 'turn-warmth': isLit })}
      data-testid="hand"
      data-lit={isLit}
    >
      {cards.map((card) => {
        const remaining = selectRemainingCount(card.count, card.lifted);
        return (
          <ResourceCard
            key={card.card}
            card={card.card}
            label={t('hand.card', { card: t(selectCardLabelKey(card.card)), count: remaining })}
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
        onClick={onOpenStack}
        disabled={isEmpty}
        aria-label={t(selectStackLabelKey(stack.kind))}
        className="pressable relative flex min-w-0 flex-1 flex-col"
        data-testid={`${stack.kind}-stack`}
      >
        <CardFace colour={stack.kind} isDimmed={isEmpty} className="h-12 w-full lg:h-16">
          <GameIcon
            concept={STACK_ICONS[stack.kind]}
            size={24}
            className="text-on-dark lg:size-8"
          />
        </CardFace>
        <span className="absolute right-0 -bottom-1.5">
          <CountBadge value={stack.count} />
        </span>
      </button>
    </div>
  );
}
