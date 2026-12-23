import { COMMODITIES, type HandCard, type HandCardCounts, RESOURCES } from '../board/board.types';

export const HAND_CARDS: readonly HandCard[] = [...RESOURCES, ...COMMODITIES];

export function readCount<TKey extends string>(
  counts: Readonly<Partial<Record<TKey, number>>>,
  key: TKey,
): number {
  return counts[key] ?? 0;
}

export function countCards(hand: HandCardCounts): number {
  return HAND_CARDS.reduce((total, card) => total + readCount(hand, card), 0);
}

export function changeCount<TKey extends string>(
  counts: Readonly<Partial<Record<TKey, number>>>,
  key: TKey,
  delta: number,
): Readonly<Partial<Record<TKey, number>>> {
  const isOtherKey = (name: string): name is TKey => name !== key;
  const others = Object.keys(counts)
    .filter(isOtherKey)
    .reduce<Partial<Record<TKey, number>>>(
      (kept, name) => ({ ...kept, [name]: readCount(counts, name) }),
      {},
    );
  const total = readCount(counts, key) + delta;
  return total === 0 ? others : { ...others, [key]: total };
}

// @FollowsBlueprint core-decision
export function addCards(hand: HandCardCounts, cards: HandCardCounts): HandCardCounts {
  return HAND_CARDS.reduce(
    (merged, card) => changeCount(merged, card, readCount(cards, card)),
    hand,
  );
}

export function removeCards(hand: HandCardCounts, cards: HandCardCounts): HandCardCounts {
  return HAND_CARDS.reduce(
    (merged, card) => changeCount(merged, card, -readCount(cards, card)),
    hand,
  );
}

export function hasCards(hand: HandCardCounts, cards: HandCardCounts): boolean {
  return HAND_CARDS.every((card) => readCount(hand, card) >= readCount(cards, card));
}

export function isCountableHand(cards: HandCardCounts): boolean {
  return Object.values(cards).every((count) => Number.isInteger(count) && count >= 0);
}

export function hasCommonCard(left: HandCardCounts, right: HandCardCounts): boolean {
  return HAND_CARDS.some((card) => readCount(left, card) > 0 && readCount(right, card) > 0);
}

export function hasOnlyResources(cards: HandCardCounts): boolean {
  return COMMODITIES.every((commodity) => readCount(cards, commodity) === 0);
}
