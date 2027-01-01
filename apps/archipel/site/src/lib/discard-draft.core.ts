import { requireAt } from '@domain/board/board-graph.core';
import {
  COMMODITIES,
  type HandCard,
  type HandCardCounts,
  RESOURCES,
} from '@domain/board/board.types';
import { HAND_CARDS } from '@domain/rules/hand.core';

function countOf(cards: HandCardCounts, card: HandCard): number {
  return cards[card] ?? 0;
}

function totalOf(cards: HandCardCounts): number {
  return Object.values(cards).reduce((total, count) => total + count, 0);
}

function withCount(cards: HandCardCounts, card: HandCard, count: number): HandCardCounts {
  const { [card]: _removed, ...others } = cards;
  return count <= 0 ? others : { ...others, [card]: count };
}

// @FollowsBlueprint core-client-state-machine
export function addToDiscard(
  chosen: HandCardCounts,
  card: HandCard,
  hand: HandCardCounts,
  required: number,
): HandCardCounts {
  if (totalOf(chosen) >= required || countOf(chosen, card) >= countOf(hand, card)) return chosen;
  return withCount(chosen, card, countOf(chosen, card) + 1);
}

export function removeFromDiscard(chosen: HandCardCounts, card: HandCard): HandCardCounts {
  return withCount(chosen, card, countOf(chosen, card) - 1);
}

export function autoPickDiscard(hand: HandCardCounts, required: number): HandCardCounts {
  let chosen: HandCardCounts = {};
  for (let picked = 0; picked < required; picked += 1) {
    const kept = (card: HandCard) => countOf(hand, card) - countOf(chosen, card);
    const largest = requireAt(
      [...HAND_CARDS].sort((left, right) => kept(right) - kept(left)),
      0,
    );
    if (kept(largest) <= 0) break;
    chosen = withCount(chosen, largest, countOf(chosen, largest) + 1);
  }
  return chosen;
}

export function keepHeldCards(
  chosen: HandCardCounts,
  hand: HandCardCounts,
  required: number,
): HandCardCounts {
  return HAND_CARDS.reduce<HandCardCounts>((kept, card) => {
    const room = required - totalOf(kept);
    return withCount(kept, card, Math.min(countOf(chosen, card), countOf(hand, card), room));
  }, {});
}

export function countDiscarded(chosen: HandCardCounts): number {
  return totalOf(chosen);
}

export function isDiscardComplete(chosen: HandCardCounts, required: number): boolean {
  return totalOf(chosen) === required;
}

export interface DiscardCardState {
  readonly card: HandCard;
  readonly kept: number;
  readonly discarded: number;
  readonly isKept: boolean;
  readonly isDiscarded: boolean;
}

export function projectDiscardCards(
  hand: HandCardCounts,
  chosen: HandCardCounts,
): DiscardCardState[] {
  const held = COMMODITIES.filter((card) => countOf(hand, card) > 0);
  return [...RESOURCES, ...held].map((card) => {
    const discarded = countOf(chosen, card);
    const kept = countOf(hand, card) - discarded;
    return { card, kept, discarded, isKept: kept > 0, isDiscarded: discarded > 0 };
  });
}

export function countHand(hand: HandCardCounts): number {
  return totalOf(hand);
}
