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
  readonly offered?: readonly HandCard[];
  readonly party?: ReactNode;
  readonly sent?: ReactNode;
  readonly footer?: ReactNode;
  readonly label?: string;
  readonly hasDropSlot?: boolean;
}

// @FollowsBlueprint organism-presentational
export function TradeTray({
  received,
  given,
  onCycleReceived,
  onDropGiven,
  aside,
  offered,
  party,
  sent,
  footer,
  label,
  hasDropSlot = true,
}: TradeTrayProps) {
  const { t } = useTranslation('game');
  const givenCards = listTrayCards(given);
  const isEditable = onCycleReceived !== undefined;
  const rowWrap = isEditable ? '' : 'flex-wrap';
  const receivedCards = listTrayCards(received, offered);
  return (
    <div
      className="bg-parchment-light rounded-panel shadow-tile flex w-full shrink-0 flex-col gap-2 px-3 py-2 cramped:gap-1 cramped:py-1 narrow:cramped:py-0.5 lg:mt-auto lg:max-w-md"
      role={label === undefined ? undefined : 'group'}
      aria-label={label}
      data-testid="trade-tray"
    >
      <div className="flex items-center gap-2">
        <div
          className={clsx('flex min-w-0 flex-1 flex-col gap-2', {
            'short:flex-row short:flex-wrap short:gap-x-4 cramped-twice:flex-row cramped-twice:flex-wrap cramped-twice:gap-x-4':
              !hasDropSlot,
          })}
        >
          <div
            className={clsx('flex items-center gap-1.5', rowWrap)}
            aria-label={t('trade.receive')}
          >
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
            {onDropGiven === undefined || !hasDropSlot ? null : (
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
      {footer}
    </div>
  );
}
