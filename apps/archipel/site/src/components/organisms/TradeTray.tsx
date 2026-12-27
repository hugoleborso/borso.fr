import { selectCardLabelKey } from '@site/lib/game-labels.core';
import type { HandCard, HandCardCounts } from '@domain/board/board.types';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import { type HandCardState, selectGivenPress } from '@site/lib/game-hand.core';
import { listTrayCards, type TrayCardState } from '@site/lib/trade-draft.core';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface TradeTrayProps {
  readonly received: HandCardCounts;
  readonly given: HandCardCounts;
  readonly hand?: readonly HandCardState[];
  readonly onCycleReceived?: (card: HandCard) => void;
  readonly onDropGiven?: (card: HandCard) => void;
  readonly onLiftGiven?: (card: HandCard) => void;
  readonly aside?: ReactNode;
  readonly party?: ReactNode;
  readonly sent?: ReactNode;
  readonly footer?: ReactNode;
  readonly answers?: ReactNode;
  readonly label?: string;
}

interface TrayRowProps {
  readonly label: string;
  readonly cards: readonly TrayCardState[];
  readonly labelOf: (tray: TrayCardState) => string;
  readonly pressOf: (tray: TrayCardState) => (() => void) | undefined;
  readonly isDraft: boolean;
  readonly children?: ReactNode;
}

const MOST_CARDS_BESIDE_THE_LABEL = 5;

function TrayRow({ label, cards, labelOf, pressOf, isDraft, children }: TrayRowProps) {
  const isCrowded = isDraft && cards.length > MOST_CARDS_BESIDE_THE_LABEL;
  return (
    <div
      className={clsx('flex items-center', {
        'gap-1.75': !isCrowded,
        'gap-1 max-lg:flex-wrap': isCrowded,
        'flex-wrap cramped:gap-x-1 cramped:gap-y-2': !isDraft,
      })}
      role="group"
      aria-label={label}
    >
      <span
        className={clsx('w-16.5 shrink-0 text-sm font-semibold', {
          'max-lg:w-full': isCrowded,
          'cramped:w-auto cramped:text-xs': !isDraft,
        })}
        aria-hidden="true"
      >
        {label}
      </span>
      {cards.map((tray) => (
        <span
          key={tray.card}
          className={clsx(
            'flex min-w-0',
            isDraft ? 'max-w-11.5 flex-1' : 'w-9 shrink-0 cramped:w-8',
          )}
        >
          <ResourceCard
            card={tray.card}
            size="tray"
            label={labelOf(tray)}
            count={tray.isHeld ? tray.count : null}
            isDimmed={!tray.isHeld}
            onPress={pressOf(tray)}
          />
        </span>
      ))}
      {children}
    </div>
  );
}

// @FollowsBlueprint organism-presentational
export function TradeTray({
  received,
  given,
  hand,
  onCycleReceived,
  onDropGiven,
  onLiftGiven,
  aside,
  party,
  sent,
  footer,
  answers,
  label,
}: TradeTrayProps) {
  const { t } = useTranslation('game');
  const isDraft = hand !== undefined;
  const offered = hand?.map(({ card }) => card);
  const presses = { drop: onDropGiven, lift: onLiftGiven };
  const pressGiven = (tray: TrayCardState) => {
    const move = selectGivenPress(tray, hand ?? []);
    const press = move === null ? undefined : presses[move];
    return press === undefined ? undefined : () => press(tray.card);
  };
  return (
    <div
      className={clsx(
        'on-panel bg-panel rounded-panel shadow-float flex w-full flex-col gap-3 px-3 pt-3 pb-3.5 cramped:gap-2 cramped:py-1 narrow:cramped:py-0.5 lg:mt-auto lg:max-w-md',
        answers === undefined
          ? 'shrink-0 landscape:max-lg:flex-row landscape:max-lg:items-center'
          : 'max-h-full min-h-0',
      )}
      role={label === undefined ? undefined : 'group'}
      aria-label={label}
      data-testid="trade-tray"
    >
      <div className="flex shrink-0 items-center gap-2 landscape:max-lg:min-w-0 landscape:max-lg:flex-1">
        <div
          className={clsx('flex min-w-0 flex-1 flex-col gap-3', {
            'short:flex-row short:flex-wrap short:gap-x-4 short:gap-y-2 cramped:gap-x-2': !isDraft,
          })}
        >
          <TrayRow
            label={t('trade.give')}
            cards={listTrayCards(given, offered)}
            labelOf={({ card, isHeld }) =>
              t(isHeld ? 'trade.giveCard' : 'trade.liftCard', { card: t(selectCardLabelKey(card)) })
            }
            pressOf={pressGiven}
            isDraft={isDraft}
          />
          <TrayRow
            label={t('trade.receive')}
            cards={listTrayCards(received, offered)}
            labelOf={({ card }) => t('trade.receiveCard', { card: t(selectCardLabelKey(card)) })}
            pressOf={({ card }) =>
              onCycleReceived === undefined ? undefined : () => onCycleReceived(card)
            }
            isDraft={isDraft}
          >
            {party}
          </TrayRow>
          {sent}
        </div>
        {aside}
      </div>
      {footer === undefined ? null : (
        <div className="landscape:max-lg:w-42 landscape:max-lg:shrink-0">{footer}</div>
      )}
      {answers}
    </div>
  );
}
