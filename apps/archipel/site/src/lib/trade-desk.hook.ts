import type { Action } from '@domain/action.types';
import type { HandCard } from '@domain/board/board.types';
import type { OfferId, TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { useState } from 'react';
import { canLiftHandCards, type SentPlay } from './game-hand.core';
import {
  listOtherSeats,
  selectOwnOffer,
  selectTradeMoment,
  type TradeMoment,
} from './game-screen.core';
import { isDraftOutdated, readEditedTerms, showOpenTrades } from './open-trades.core';
import * as trade from './trade-draft.core';

export interface TradeDesk {
  readonly draft: trade.TradeDraft;
  readonly table: SeatView;
  readonly moment: TradeMoment;
  readonly offer: TradeOffer | null;
  readonly canSend: boolean;
  readonly bankTrade: Action | null;
  readonly liftCard: (card: HandCard) => void;
  readonly dropGiven: (card: HandCard) => void;
  readonly cycleReceived: (card: HandCard) => void;
  readonly answer: (kind: 'accept' | 'refuse') => void;
  readonly sendOnOffer: (compose: (offer: OfferId) => Action) => void;
  readonly sendDraft: () => void;
  readonly tradeWithBank: () => void;
  readonly withdraw: () => void;
  readonly cancel: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useTradeDesk(
  view: SeatView,
  play: SentPlay,
  send: (action: Action, onDone?: () => void) => void,
): TradeDesk {
  const [held, setHeld] = useState<trade.TradeDraft>(trade.EMPTY_DRAFT);
  const isOutdated = isDraftOutdated(view, held);
  if (isOutdated) setHeld(trade.EMPTY_DRAFT);
  const draft = isOutdated ? trade.EMPTY_DRAFT : held;
  const reset = () => setHeld(trade.EMPTY_DRAFT);
  const openOffer = selectOwnOffer(view);
  const table = showOpenTrades(view, play, draft);
  const moment = selectTradeMoment(table);
  const offer = moment.kind === 'none' ? null : moment.offer;
  const isCounter = moment.kind === 'incoming-offer';
  const withdraw = (onDone?: () => void) => {
    if (openOffer !== null) send(trade.composeWithdraw(openOffer.id), onDone);
  };
  const bankTrade = trade.findBankTrade(draft, view.legalActions);
  const redraft = (change: (from: trade.TradeDraft) => trade.TradeDraft) => {
    const { isPending } = play;
    if (!isPending) withdraw();
    setHeld(change(readEditedTerms(openOffer, draft)));
  };
  const sendOnOffer = (compose: (offerId: OfferId) => Action) => {
    if (offer !== null) send(compose(offer.id), reset);
  };
  const sendOffer = () => send(trade.composeOffer(draft, listOtherSeats(view)), reset);
  return {
    draft,
    table,
    moment,
    offer,
    canSend: trade.isDraftComplete(draft) && !play.isPending,
    bankTrade,
    liftCard: (card) => {
      if (!canLiftHandCards(view)) return;
      redraft((from) => trade.liftCard(from, card, view.ownHand?.hand ?? {}));
    },
    dropGiven: (card) => redraft((from) => trade.dropCard(from, card)),
    cycleReceived: (card) => redraft((from) => trade.cycleReceived(from, card)),
    answer: (kind) => sendOnOffer((offerId) => trade.composeAnswer(offerId, kind)),
    sendOnOffer,
    sendDraft: () => {
      if (isCounter) {
        sendOnOffer((offerId) => trade.composeCounter(draft, offerId));
      } else if (openOffer === null) sendOffer();
      else withdraw(sendOffer);
    },
    tradeWithBank: () => {
      if (bankTrade !== null) send(bankTrade, reset);
    },
    withdraw: () => withdraw(),
    cancel: () => {
      withdraw();
      reset();
    },
  };
}
