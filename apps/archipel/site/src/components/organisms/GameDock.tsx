import type { HandCard } from '@domain/board/board.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { TermsLine } from '@site/components/molecules/TermsLine';
import { OwnOfferTray } from '@site/components/organisms/OwnOfferTray';
import { TradeActions } from '@site/components/organisms/TradeActions';
import { TradeTray } from '@site/components/organisms/TradeTray';
import { describeGameDock, type GameDockFacts } from '@site/lib/game-dock.core';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import type { TradeDraft } from '@site/lib/trade-draft.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface OfferParty {
  readonly name: string;
  readonly body: string;
  readonly ink: string;
}

interface GameDockProps extends GameDockFacts {
  readonly ownColour: PlayerColour | null;
  readonly proposer: OfferParty | null;
  readonly draft: TradeDraft;
  readonly nameOf: (seat: SeatIndex) => string;
  readonly paintOf: (seat: SeatIndex) => SeatPaint | null;
  readonly onCycleReceived: (card: HandCard) => void;
  readonly onDropGiven: (card: HandCard) => void;
  readonly onCancelPending: () => void;
  readonly onConfirmPending: () => void;
  readonly onAcceptOffer: () => void;
  readonly onRefuseOffer: () => void;
  readonly onWithdraw: () => void;
  readonly onConfirmWith: (seat: SeatIndex) => void;
  readonly canSend: boolean;
  readonly onLiftGiven: (card: HandCard) => void;
  readonly onCancelDraft: () => void;
  readonly onSendDraft: () => void;
  readonly onTradeWithBank: () => void;
}

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameDock(props: GameDockProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const { proposer, draft } = props;
  const view = describeGameDock(props);
  if (view.kind === 'confirm') {
    return (
      <div
        className="on-panel bg-panel shadow-tile mt-auto flex h-16 w-44 shrink-0 items-center gap-2 rounded-full pr-2 pl-5 lg:h-18 lg:w-52"
        data-testid="confirm-bar"
      >
        <ConceptIcon concept={`action.${view.pending.type}`} colour={props.ownColour} size={30} />
        <span className="flex-1" />
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={props.onCancelPending}
        />
        <IconButton
          concept="marker.accept"
          label={t('confirm')}
          tone="go"
          size="round"
          isDisabled={props.isSending}
          onPress={props.onConfirmPending}
        />
      </div>
    );
  }
  if (view.kind === 'own-offer') {
    return (
      <OwnOfferTray
        offer={view.offer}
        isSending={props.isSending}
        nameOf={props.nameOf}
        paintOf={props.paintOf}
        onCycleReceived={props.onCycleReceived}
        onDropGiven={props.onDropGiven}
        onWithdraw={props.onWithdraw}
        onConfirmWith={props.onConfirmWith}
      />
    );
  }
  if (view.kind === 'incoming-offer') {
    return (
      <TradeTray
        received={view.offer.give}
        given={view.offer.receive}
        sent={
          view.sent.counter === null ? null : (
            <span className="border-hairline border-t pt-1.5" data-testid="sent-counter">
              <TermsLine
                terms={view.sent.counter}
                label={t('trade.counterSent', {
                  name: proposer?.name ?? '',
                  ...spokenTerms(view.sent.counter),
                })}
              />
            </span>
          )
        }
        party={
          <span
            className="ml-auto max-w-full min-w-0 rounded-chip ring-1 ring-piece-outline/50 px-1.5 text-sm font-semibold wrap-anywhere"
            style={{ backgroundColor: proposer?.body, color: proposer?.ink }}
            data-testid="offer-proposer"
          >
            {proposer?.name ?? ''}
          </span>
        }
        aside={
          <div className="flex shrink-0 flex-col items-center gap-2">
            <span className={clsx('rounded-full', { 'ring-sun ring-4': view.sent.hasAccepted })}>
              <IconButton
                concept="marker.accept"
                label={t('trade.accept')}
                tone="go"
                size="round"
                isPressed={view.sent.hasAccepted}
                isDisabled={view.isAcceptHeld}
                onPress={props.onAcceptOffer}
              />
            </span>
            <IconButton
              concept="marker.refuse"
              label={t('trade.refuse')}
              tone="stop"
              size="round"
              isDisabled={props.isSending}
              onPress={props.onRefuseOffer}
            />
          </div>
        }
      />
    );
  }
  if (view.kind === 'draft') {
    return (
      <TradeTray
        received={draft.receive}
        given={draft.give}
        hand={props.hand}
        onCycleReceived={props.onCycleReceived}
        onDropGiven={props.onDropGiven}
        onLiftGiven={props.onLiftGiven}
        footer={
          <TradeActions
            isCounter={view.isCounter}
            canSend={props.canSend}
            canTradeWithBank={view.canTradeWithBank}
            bankRate={view.bankRate}
            onCancel={props.onCancelDraft}
            onSend={props.onSendDraft}
            onTradeWithBank={props.onTradeWithBank}
          />
        }
      />
    );
  }
  return null;
}
