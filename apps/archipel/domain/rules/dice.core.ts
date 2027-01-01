import type { DicePair, DieFace } from '../dice.types';
import { IllegalStateError } from '../illegal-state.core';

// eslint-disable-next-line no-magic-numbers -- the six faces of one die, in order
export const DIE_FACES: readonly DieFace[] = [1, 2, 3, 4, 5, 6];

export const BLOCKER_TOTAL = 7;

export const EVERY_DICE_PAIR: readonly DicePair[] = DIE_FACES.flatMap((first) =>
  DIE_FACES.map((second): DicePair => [first, second]),
);

export function sumDice(dice: DicePair): number {
  return dice[0] + dice[1];
}

function findPair(deck: readonly DicePair[], dice: DicePair): number {
  return deck.findIndex((pair) => pair[0] === dice[0] && pair[1] === dice[1]);
}

export function hasPair(deck: readonly DicePair[], dice: DicePair): boolean {
  return findPair(deck, dice) !== -1;
}

// @FollowsBlueprint core-decision
export function drawBalancedPair(deck: readonly DicePair[], dice: DicePair): readonly DicePair[] {
  const index = findPair(deck, dice);
  if (index === -1)
    throw new IllegalStateError(`The balanced dice deck holds no ${dice.join('-')}`);
  const remaining = deck.filter((_pair, position) => position !== index);
  return remaining.length === 0 ? EVERY_DICE_PAIR : remaining;
}
