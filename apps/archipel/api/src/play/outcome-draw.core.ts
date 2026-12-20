import type { Action, RandomOutcome, ServerEvent } from '@domain/action.types';
import { RESOURCES, COMMODITIES } from '@domain/board/board.types';
import type { DicePair } from '@domain/dice.types';
import { DEVELOPMENT_CARDS, type GameState } from '@domain/game-state.types';
import { EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { requireSeat } from '@domain/rules/game-access.core';
import { readCount } from '@domain/rules/hand.core';
import { IllegalStateError } from '@domain/illegal-state.core';

export type PickIndex = (size: number) => number;

const HAND_CARDS = [...RESOURCES, ...COMMODITIES] as const;

function pickFrom<Item>(items: readonly Item[], pick: PickIndex): Item {
  const drawn = items[pick(items.length)];
  if (drawn === undefined) throw new IllegalStateError(`Nothing to draw among ${items.length}`);
  return drawn;
}

function pickWeighted<Item extends string>(
  items: readonly Item[],
  counts: Readonly<Partial<Record<Item, number>>>,
  pick: PickIndex,
): Item {
  return pickFrom(
    items.flatMap((item) => Array.from({ length: readCount(counts, item) }, () => item)),
    pick,
  );
}

function drawDice(state: GameState, pick: PickIndex): DicePair {
  return pickFrom(state.decks.balancedDice ?? EVERY_DICE_PAIR, pick);
}

// @FollowsBlueprint core-decision
export function drawOutcome(
  state: GameState,
  entry: Action | ServerEvent,
  pick: PickIndex,
): RandomOutcome | null {
  switch (entry.type) {
    case 'game-started':
      return { firstSeat: pick(state.seats.length) };
    case 'roll':
      return { dice: drawDice(state, pick) };
    case 'buy-development-card':
      return {
        developmentCard: pickWeighted(DEVELOPMENT_CARDS, state.decks.developmentCards, pick),
      };
    case 'steal':
      return {
        stolenCards: [
          {
            victim: entry.victim,
            card: pickWeighted(HAND_CARDS, requireSeat(state, entry.victim).hand, pick),
          },
        ],
      };
    default:
      return null;
  }
}
