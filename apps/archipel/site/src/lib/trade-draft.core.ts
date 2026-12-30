import type { Action } from '@domain/action.types';
import type { HandCard, HandCardCounts } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { OfferId } from '@domain/game-state.types';
import { HAND_CARDS } from '@domain/rules/hand.core';

export interface TradeDraft {
  readonly give: HandCardCounts;
  readonly receive: HandCardCounts;
}

export const EMPTY_DRAFT: TradeDraft = { give: {}, receive: {} };
export const MAXIMUM_RECEIVED_OF_ONE_CARD = 4;

function countOf(cards: HandCardCounts, card: HandCard): number {
  return cards[card] ?? 0;
}

function withCount(cards: HandCardCounts, card: HandCard, count: number): HandCardCounts {
  const { [card]: _removed, ...others } = cards;
  return count <= 0 ? others : { ...others, [card]: count };
}

function totalOf(cards: HandCardCounts): number {
  return Object.values(cards).reduce((total, count) => total + count, 0);
}

// @FollowsBlueprint core-client-state-machine
export function liftCard(draft: TradeDraft, card: HandCard, hand: HandCardCounts): TradeDraft {
  const lifted = countOf(draft.give, card);
  if (lifted >= countOf(hand, card)) return draft;
  return { ...draft, give: withCount(draft.give, card, lifted + 1) };
}

export function dropCard(draft: TradeDraft, card: HandCard): TradeDraft {
  return { ...draft, give: withCount(draft.give, card, countOf(draft.give, card) - 1) };
}

export function cycleReceived(draft: TradeDraft, card: HandCard): TradeDraft {
  const next = (countOf(draft.receive, card) + 1) % (MAXIMUM_RECEIVED_OF_ONE_CARD + 1);
  return { ...draft, receive: withCount(draft.receive, card, next) };
}

export function isDraftStarted(draft: TradeDraft): boolean {
  return totalOf(draft.give) + totalOf(draft.receive) > 0;
}

export function isDraftComplete(draft: TradeDraft): boolean {
  return totalOf(draft.give) > 0 && totalOf(draft.receive) > 0;
}

function isSameCards(left: HandCardCounts, right: HandCardCounts): boolean {
  return HAND_CARDS.every((card) => countOf(left, card) === countOf(right, card));
}

export function findBankTrade(draft: TradeDraft, legalActions: readonly Action[]): Action | null {
  return (
    legalActions.find(
      (action) =>
        action.type === 'trade-with-bank' &&
        isSameCards(action.give, draft.give) &&
        isSameCards(action.receive, draft.receive),
    ) ?? null
  );
}

export function readBankRate(trade: Action | null): number | null {
  if (trade?.type !== 'trade-with-bank') return null;
  const rate = totalOf(trade.give) / totalOf(trade.receive);
  return Number.isInteger(rate) ? rate : null;
}

export function composeOffer(draft: TradeDraft, recipients: readonly SeatIndex[]): Action {
  return { type: 'offer-trade', give: draft.give, receive: draft.receive, recipients };
}

export function composeCounter(draft: TradeDraft, offer: OfferId): Action {
  return {
    type: 'answer-trade',
    offer,
    answer: { kind: 'counter', give: draft.give, receive: draft.receive },
  };
}

export function composeWithdraw(offer: OfferId): Action {
  return { type: 'withdraw-trade', offer };
}

export function composeConfirm(offer: OfferId, partner: SeatIndex): Action {
  return { type: 'confirm-trade', offer, partner };
}

export function composeAnswer(offer: OfferId, kind: 'accept' | 'refuse'): Action {
  return { type: 'answer-trade', offer, answer: { kind } };
}

export interface TrayCardState {
  readonly card: HandCard;
  readonly count: number;
  readonly isHeld: boolean;
}

export function listTrayCards(
  cards: HandCardCounts,
  offered?: readonly HandCard[],
): TrayCardState[] {
  return HAND_CARDS.map((card) => {
    const count = countOf(cards, card);
    return { card, count, isHeld: count > 0 };
  }).filter((tray) => tray.isHeld || offered?.includes(tray.card) === true);
}

export function canSendDraft(draft: TradeDraft, isSending: boolean): boolean {
  return isDraftComplete(draft) && !isSending;
}

const MOST_CARDS_BESIDE_THE_LABEL = 5;

export function isTrayRowCrowded(cardCount: number, isDraft: boolean): boolean {
  return isDraft && cardCount > MOST_CARDS_BESIDE_THE_LABEL;
}
