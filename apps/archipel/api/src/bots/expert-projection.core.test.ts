import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import { makeCitiesMain } from '@domain/cities/cities-fixture.test-utils';
import type { HandCardCounts } from '@domain/board/board.types';
import type { GameState } from '@domain/game-state.types';
import { withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { readPosition } from './bot-position.core';
import { STYLE_WEIGHTS } from './bot-styles.core';
import { projectSolidAction } from './expansion-value.core';
import {
  CHASE_BLOCKER_VALUE,
  HELD_COMMODITY_VALUE,
  projectExpertAction,
} from './expert-projection.core';

const WEIGHTS = STYLE_WEIGHTS.merchant;
const OWN_CORNER = 30;
const OWN_TILE = 23;

function bonusOf(state: GameState, action: Action): number {
  const view = viewOf(state, 0);
  return projectExpertAction(view, readPosition(view), action, WEIGHTS).bonus;
}

function discardFrom(hand: HandCardCounts, cards: HandCardCounts): number {
  return bonusOf(withHand(makeCitiesMain(0), 0, hand), { type: 'discard', cards });
}

// @FollowsBlueprint test-pure-unit
describe('projectExpertAction', () => {
  it('counts each commodity it keeps, up to five of a kind', () => {
    expect(discardFrom({ paper: 2 }, { paper: 1 })).toBeCloseTo(-HELD_COMMODITY_VALUE);
    expect(discardFrom({ cloth: 6 }, { cloth: 1 })).toBeCloseTo(0);
    expect(discardFrom({ wood: 2 }, { wood: 1 })).toBeCloseTo(0);
  });

  it('chases the blocker off its own tile, and leaves it on the tile of a rival', () => {
    const chase: Action = { type: 'chase-blocker', defender: OWN_CORNER };
    const table = withBuilding(makeCitiesMain(0), 0, OWN_CORNER);
    expect(bonusOf({ ...table, blocker: OWN_TILE }, chase)).toBe(CHASE_BLOCKER_VALUE);
    expect(bonusOf({ ...table, blocker: 6 }, chase)).toBe(0);
    expect(bonusOf({ ...table, blocker: OWN_TILE }, { type: 'end-turn' })).toBe(0);
  });

  it('projects any other move as a Confirmé does', () => {
    const view = viewOf(
      withHand(withBuilding(makeCitiesMain(0), 0, OWN_CORNER), 0, { wood: 4 }),
      0,
    );
    const trade: Action = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } };
    expect(projectExpertAction(view, readPosition(view), trade, WEIGHTS)).toEqual(
      projectSolidAction(view, readPosition(view), trade, WEIGHTS),
    );
  });
});
