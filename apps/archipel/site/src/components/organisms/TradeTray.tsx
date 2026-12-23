import { selectCardLabelKey } from '@site/lib/game-labels.core';
import type { HandCard, HandCardCounts } from '@domain/board/board.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import { listTrayCards } from '@site/lib/trade-draft.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface TradeTrayProps {
  readonly received: HandCardCounts;
  readonly given: HandCardCounts;
  readonly onCycleReceived?: (card: HandCard) => void;
  readonly onDropGiven?: (card: HandCard) => void;
  readonly aside?: ReactNode;
  readonly accent?: string;
  readonly offered?: readonly HandCard[];
  readonly party?: ReactNode;
  readonly sent?: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function TradeTray({
  received,
  given,
  onCycleReceived,
  onDropGiven,
  aside,
  accent,
  offered,
  party,
  sent,
}: TradeTrayProps) {
  const { t } = useTranslation('game');
  const givenCards = listTrayCards(given, false);
  const isEditable = onCycleReceived !== undefined;
  const rowWrap = isEditable ? '' : 'flex-wrap';
  const receivedCards = listTrayCards(received, isEditable, offered);
  return (
    <div
      className="bg-parchment-light rounded-panel shadow-panel flex shrink-0 items-center gap-2 border-l-8 p-2"
      style={{ borderLeftColor: accent ?? 'var(--color-parchment-edge)' }}
      data-testid="trade-tray"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className={clsx('flex items-center gap-1.5', rowWrap)} aria-label={t('trade.receive')}>
          <GameIcon concept="action.take-cards" size={20} className="text-yes shrink-0" />
          {receivedCards.map(({ card, count, isHeld }) => (
            <span key={card} className="flex w-9 min-w-0 shrink">
              <ResourceCard
                card={card}
                size="small"
                label={t('trade.receiveCard', { card: t(selectCardLabelKey(card)) })}
                count={isHeld ? count : null}
                isDimmed={!isHeld}
                onPress={onCycleReceived === undefined ? undefined : () => onCycleReceived(card)}
              />
            </span>
          ))}
          {party}
        </div>
        <div
          className={clsx('flex min-h-10 items-center gap-1.5', rowWrap)}
          aria-label={t('trade.give')}
        >
          <GameIcon concept="action.give-cards" size={20} className="text-no shrink-0" />
          {givenCards.map(({ card, count }) => (
            <span key={card} className="flex w-9 min-w-0 shrink">
              <ResourceCard
                card={card}
                size="small"
                label={t('trade.giveCard', { card: t(selectCardLabelKey(card)) })}
                count={count}
                onPress={onDropGiven === undefined ? undefined : () => onDropGiven(card)}
              />
            </span>
          ))}
          {onDropGiven === undefined ? null : (
            <span
              className="border-parchment-edge/50 rounded-card h-10 w-9 shrink-0 border-2 border-dashed"
              aria-hidden="true"
              data-testid="drop-slot"
            />
          )}
        </div>
        {sent}
      </div>
      {aside}
    </div>
  );
}
