import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { TradeOffer } from '@domain/game-state.types';
import { type DockMode, type HandCardState, selectBankRate } from './game-hand.core';
import { readAnswer, readSentAnswer, type SentAnswer } from './trade-answers.core';

export interface GameDockFacts {
  readonly mode: DockMode;
  readonly pending: Action | null;
  readonly offer: TradeOffer | null;
  readonly own: SeatIndex | null;
  readonly isSending: boolean;
  readonly canAccept: boolean;
  readonly hand: readonly HandCardState[];
  readonly bankTrade: Action | null;
}

export type GameDockView =
  | { readonly kind: 'empty' }
  | { readonly kind: 'confirm'; readonly pending: Action }
  | { readonly kind: 'own-offer'; readonly offer: TradeOffer }
  | {
      readonly kind: 'incoming-offer';
      readonly offer: TradeOffer;
      readonly sent: SentAnswer;
      readonly isAcceptHeld: boolean;
    }
  | {
      readonly kind: 'draft';
      readonly isCounter: boolean;
      readonly canTradeWithBank: boolean;
      readonly bankRate: number | null;
    };

const EMPTY_DOCK: GameDockView = { kind: 'empty' };

// @FollowsBlueprint core-view-projection
export function describeGameDock(facts: GameDockFacts): GameDockView {
  const { mode, pending, offer, isSending, hand, bankTrade } = facts;
  switch (mode) {
    case 'confirm':
      return pending === null ? EMPTY_DOCK : { kind: 'confirm', pending };
    case 'own-offer':
      return offer === null ? EMPTY_DOCK : { kind: 'own-offer', offer };
    case 'incoming-offer':
      return offer === null
        ? EMPTY_DOCK
        : {
            kind: 'incoming-offer',
            offer,
            sent: readSentAnswer(readAnswer(offer, facts.own)),
            isAcceptHeld: isSending || !facts.canAccept,
          };
    case 'counter':
    case 'draft':
      return {
        kind: 'draft',
        isCounter: mode === 'counter',
        canTradeWithBank: bankTrade !== null && !isSending,
        bankRate: selectBankRate(hand, bankTrade),
      };
    case 'log':
      return EMPTY_DOCK;
  }
}
