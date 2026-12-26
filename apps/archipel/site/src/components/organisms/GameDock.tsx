import type { Action } from '@domain/action.types';
import type { HandCard } from '@domain/board/board.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { TradeOffer } from '@domain/game-state.types';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import { IconButton } from '@site/components/molecules/IconButton';
import { TermsLine } from '@site/components/molecules/TermsLine';
import { OwnOfferTray } from '@site/components/organisms/OwnOfferTray';
import { TradeActions } from '@site/components/organisms/TradeActions';
import { TradeTray } from '@site/components/organisms/TradeTray';
import { type DockMode, type HandCardState, selectBankRate } from '@site/lib/game-hand.core';
import { shortenNickname } from '@site/lib/nickname.utils';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import type { TradeDraft } from '@site/lib/trade-draft.core';
import { readAnswer, readSentAnswer } from '@site/lib/trade-answers.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

export interface OfferParty {
  readonly name: string;
  readonly body: string;
  readonly ink: string;
}

interface GameDockProps {
  readonly mode: DockMode;
  readonly pending: Action | null;
  readonly offer: TradeOffer | null;
  readonly own: SeatIndex | null;
  readonly ownColour: PlayerColour | null;
  readonly proposer: OfferParty | null;
  readonly draft: TradeDraft;
  readonly isSending: boolean;
  readonly canAccept: boolean;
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
  readonly hand: readonly HandCardState[];
  readonly canSend: boolean;
  readonly bankTrade: Action | null;
  readonly onLiftGiven: (card: HandCard) => void;
  readonly onCancelDraft: () => void;
  readonly onSendDraft: () => void;
  readonly onTradeWithBank: () => void;
}

// @FollowsBlueprint organism-one-band-answering-the-moment
export function GameDock(props: GameDockProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const { mode, pending, offer, proposer, draft } = props;
  const sent = readSentAnswer(readAnswer(offer, props.own));
  if (mode === 'confirm' && pending !== null) {
    return (
      <div
        className="on-panel bg-panel shadow-tile mt-auto flex h-16 w-44 shrink-0 items-center gap-2 rounded-full pr-2 pl-5 lg:h-18 lg:w-52"
        data-testid="confirm-bar"
      >
        <ConceptIcon concept={`action.${pending.type}`} colour={props.ownColour} size={30} />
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
  if (mode === 'own-offer' && offer !== null) {
    return (
      <OwnOfferTray
        offer={offer}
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
  if (mode === 'incoming-offer' && offer !== null) {
    return (
      <TradeTray
        received={offer.give}
        given={offer.receive}
        sent={
          sent.counter === null ? null : (
            <span className="border-parchment-edge border-t pt-1.5" data-testid="sent-counter">
              <TermsLine
                terms={sent.counter}
                label={t('trade.counterSent', {
                  name: proposer?.name ?? '',
                  ...spokenTerms(sent.counter),
                })}
              />
            </span>
          )
        }
        party={
          <span
            className="ml-auto shrink-0 rounded-chip ring-1 ring-piece-outline/50 px-1.5 text-sm font-semibold whitespace-nowrap"
            style={{ backgroundColor: proposer?.body, color: proposer?.ink }}
            data-testid="offer-proposer"
          >
            {shortenNickname(proposer?.name ?? '')}
          </span>
        }
        aside={
          <div className="flex shrink-0 flex-col items-center gap-2">
            <span className={clsx('rounded-full', { 'ring-gold ring-4': sent.hasAccepted })}>
              <IconButton
                concept="marker.accept"
                label={t('trade.accept')}
                tone="go"
                size="round"
                isPressed={sent.hasAccepted}
                isDisabled={props.isSending || !props.canAccept}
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
  if (mode === 'draft' || mode === 'counter') {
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
            isCounter={mode === 'counter'}
            canSend={props.canSend}
            canTradeWithBank={props.bankTrade !== null && !props.isSending}
            bankRate={selectBankRate(props.hand, props.bankTrade)}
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
