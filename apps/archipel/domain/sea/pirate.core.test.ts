import { describe, expect, it } from 'vitest';
import type { GameState, PendingDecision } from '../game-state.types';
import { MOMENT, withHand } from '../rules/game-fixture.test-utils';
import { listPirateVictims, preparePirateMove } from './pirate.core';
import { requireSea } from './sea-access.core';
import { listTilesOf, makeSeaMain, withSea, withShips } from './sea-fixture.test-utils';

const BASE = makeSeaMain();
const SEA_TILE = listTilesOf(BASE, 'sea')[0] ?? 0;
const OTHER_SEA_TILE = listTilesOf(BASE, 'sea')[1] ?? 0;
const LAND_TILE = listTilesOf(BASE, 'wood')[0] ?? 0;
const SHORE = BASE.board.edges
  .filter((edge) => edge.tiles.includes(SEA_TILE))
  .map((edge) => edge.id);
const DECIDE: PendingDecision = { kind: 'move-blocker', seat: 0, blockers: ['blocker', 'pirate'] };

function deciding(state: GameState = BASE, decision: PendingDecision = DECIDE): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

function apply(state: GameState, tile: number): GameState {
  return preparePirateMove(state, 0, tile).apply({ outcome: null, at: MOMENT, revision: 1 });
}

// @FollowsBlueprint test-pure-unit
describe('preparePirateMove', () => {
  it('refuses outside a blocker decision of this seat, or when only the blocker may move', () => {
    expect(preparePirateMove(BASE, 0, SEA_TILE).refusal).toBe('wrong-phase');
    expect(preparePirateMove(deciding(), 1, SEA_TILE).refusal).toBe('nothing-to-decide');
    const discard: PendingDecision = { kind: 'discard', seat: 0, count: 4, cause: 'seven' };
    expect(preparePirateMove(deciding(BASE, discard), 0, SEA_TILE).refusal).toBe(
      'nothing-to-decide',
    );
    const landOnly: PendingDecision = { ...DECIDE, blockers: ['blocker'] };
    expect(preparePirateMove(deciding(BASE, landOnly), 0, SEA_TILE).refusal).toBe(
      'blocker-inactive',
    );
    const stealFirst: GameState = {
      ...BASE,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'steal', seat: 0, victims: [1] }, DECIDE],
    };
    expect(preparePirateMove(stealFirst, 0, SEA_TILE).refusal).toBeNull();
  });

  it('moves only to another sea tile', () => {
    expect(preparePirateMove(deciding(), 0, 9999).refusal).toBe('spot-not-legal');
    expect(preparePirateMove(deciding(), 0, LAND_TILE).refusal).toBe('spot-not-legal');
    const already = deciding(withSea(BASE, { pirate: SEA_TILE }));
    expect(preparePirateMove(already, 0, SEA_TILE).refusal).toBe('blocker-must-move');
    expect(preparePirateMove(already, 0, OTHER_SEA_TILE).refusal).toBeNull();
  });

  it('goes back to the turn when no ship owner beside it holds a card', () => {
    const moved = apply(deciding(), SEA_TILE);
    expect(requireSea(moved).pirate).toBe(SEA_TILE);
    expect(moved.pending).toEqual([]);
    expect(moved.phase).toBe('main');
    const beforeRoll = deciding({
      ...BASE,
      turn: { seat: 0, number: 1, hasRolled: false, buildWindow: null },
    });
    expect(apply(beforeRoll, SEA_TILE).phase).toBe('roll');
  });

  it('asks whom to steal from among the ship owners beside it', () => {
    const withOwners = withHand(
      withHand(withShips(withShips(BASE, 2, [SHORE[0] ?? 0]), 1, SHORE.slice(1, 3)), 1, { ore: 1 }),
      2,
      { wool: 2 },
    );
    const far = BASE.board.edges.find((edge) => !edge.tiles.includes(SEA_TILE))?.id ?? 0;
    const withFarOwner = withHand(withShips(withOwners, 3, [far]), 3, { brick: 1 });
    const moved = apply(deciding(withFarOwner), SEA_TILE);
    expect(moved.pending).toEqual([{ kind: 'steal', seat: 0, victims: [1, 2] }]);
    expect(moved.phase).toBe('awaiting-decisions');
  });
});

describe('listPirateVictims', () => {
  it('leaves out the mover, owners without cards and ships elsewhere', () => {
    const elsewhere = BASE.board.edges.find((edge) => !edge.tiles.includes(SEA_TILE))?.id ?? 0;
    const state = withHand(
      withHand(
        withShips(withShips(withShips(BASE, 0, [SHORE[0] ?? 0]), 1, [SHORE[1] ?? 0]), 3, [
          elsewhere,
        ]),
        0,
        { ore: 1 },
      ),
      3,
      { ore: 1 },
    );
    expect(listPirateVictims(state, 0, SEA_TILE)).toEqual([]);
    expect(listPirateVictims(withHand(state, 1, { wood: 1 }), 0, SEA_TILE)).toEqual([1]);
  });
});
