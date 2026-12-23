import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceRecord } from '../reduce.core';
import { isProtectedByFriendlyBlocker, listStealVictims } from './blocker.core';
import {
  act,
  makeMainPhase,
  makeRecord,
  refusalOf,
  withBuilding,
  withHand,
} from './game-fixture.test-utils';

const DESERT = 16;
const BRICK_EIGHT = 5;
const WOOD_TEN = 6;
const SEA = 0;
const CORNER_OF_BRICK_AND_WOOD = 0;
const CORNER_OF_BRICK_ORE_WOOD = 2;

function afterSeven(state: GameState, seat = 0): GameState {
  const waiting: GameState = {
    ...state,
    phase: 'roll',
    turn: { seat, number: 1, hasRolled: false, buildWindow: null },
  };
  return act(waiting, seat, { type: 'roll' }, { dice: [3, 4] });
}

function withTwoLandTiles(state: GameState): GameState {
  const kept = new Set([BRICK_EIGHT, WOOD_TEN, DESERT]);
  return {
    ...state,
    board: {
      ...state.board,
      tiles: state.board.tiles.map((tile) =>
        kept.has(tile.id)
          ? tile
          : { ...tile, face: { kind: 'revealed', terrain: 'sea', numberToken: null } },
      ),
    },
  };
}

// @FollowsBlueprint test-pure-unit
describe('discarding on a seven', () => {
  it('waits for every seat over the limit, in any order, then for the blocker', () => {
    const crowded = withHand(withHand(makeMainPhase(0), 1, { wood: 9 }), 3, { ore: 4, wool: 4 });
    const seven = afterSeven(crowded);
    expect(seven.pending).toEqual([
      { kind: 'discard', seat: 1, count: 4, cause: 'seven' },
      { kind: 'discard', seat: 3, count: 4, cause: 'seven' },
    ]);
    const first = act(seven, 3, { type: 'discard', cards: { ore: 2, wool: 2 } });
    expect([first.pending, first.seats[3]?.hand, first.bank.ore]).toEqual([
      [{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }],
      { ore: 2, wool: 2 },
      21,
    ]);
    const both = act(first, 1, { type: 'discard', cards: { wood: 4 } });
    expect(both.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);
  });

  it('refuses the wrong count, cards not held, a negative count and a seat that owes nothing', () => {
    const seven = afterSeven(withHand(makeMainPhase(0), 1, { wood: 6, ore: 2 }));
    expect(refusalOf(seven, 1, { type: 'discard', cards: { wood: 3 } })).toBe('invalid-discard');
    expect(refusalOf(seven, 1, { type: 'discard', cards: { ore: 4 } })).toBe('invalid-discard');
    expect(refusalOf(seven, 1, { type: 'discard', cards: { wood: 5, ore: -1 } })).toBe(
      'invalid-discard',
    );
    expect(refusalOf(seven, 2, { type: 'discard', cards: {} })).toBe('nothing-to-decide');
    expect(refusalOf(seven, 1, { type: 'discard', cards: { wood: 2, ore: 2 } })).toBeNull();
    expect(refusalOf(makeMainPhase(0), 1, { type: 'discard', cards: { wood: 4 } })).toBe(
      'wrong-phase',
    );
  });
});

describe('moving the blocker', () => {
  it('is for the seat asked, to another land tile, never the pirate', () => {
    const seven = afterSeven(makeMainPhase(0));
    expect(
      refusalOf(seven, 1, { type: 'move-blocker', blocker: 'blocker', tile: BRICK_EIGHT }),
    ).toBe('nothing-to-decide');
    expect(
      refusalOf(seven, 0, { type: 'move-blocker', blocker: 'pirate', tile: BRICK_EIGHT }),
    ).toBe('blocker-inactive');
    expect(refusalOf(seven, 0, { type: 'move-blocker', blocker: 'blocker', tile: DESERT })).toBe(
      'blocker-must-move',
    );
    expect(refusalOf(seven, 0, { type: 'move-blocker', blocker: 'blocker', tile: SEA })).toBe(
      'spot-not-legal',
    );
    expect(refusalOf(seven, 0, { type: 'move-blocker', blocker: 'blocker', tile: 99 })).toBe(
      'spot-not-legal',
    );
  });

  it('with nobody to rob, returns to the main phase after a rolled seven', () => {
    const moved = act(afterSeven(makeMainPhase(0)), 0, {
      type: 'move-blocker',
      blocker: 'blocker',
      tile: BRICK_EIGHT,
    });
    expect([moved.blocker, moved.phase, moved.pending]).toEqual([BRICK_EIGHT, 'main', []]);
  });

  it('asks to steal from the seats beside the tile that hold a card, the mover excluded', () => {
    const beside = withHand(
      withHand(
        withBuilding(
          withBuilding(withBuilding(withBuilding(makeMainPhase(0), 2, 1), 1, 3), 0, 0),
          3,
          CORNER_OF_BRICK_ORE_WOOD,
        ),
        2,
        { ore: 1 },
      ),
      1,
      { wool: 1 },
    );
    const moved = act(afterSeven(withHand(beside, 0, { wood: 1 })), 0, {
      type: 'move-blocker',
      blocker: 'blocker',
      tile: BRICK_EIGHT,
    });
    expect([moved.phase, moved.pending]).toEqual([
      'awaiting-decisions',
      [{ kind: 'steal', seat: 0, victims: [1, 2] }],
    ]);
    expect(listStealVictims(withBuilding(beside, 2, 4), 0, BRICK_EIGHT)).toEqual([1, 2]);
  });
});

describe('the friendly blocker', () => {
  it('keeps the blocker off tiles beside seats with two points or fewer', () => {
    const friendly = withBuilding(
      makeMainPhase(0, { friendlyBlocker: true }),
      1,
      CORNER_OF_BRICK_ORE_WOOD,
    );
    expect(
      refusalOf(afterSeven(friendly), 0, {
        type: 'move-blocker',
        blocker: 'blocker',
        tile: BRICK_EIGHT,
      }),
    ).toBe('friendly-blocker-protects');
    expect(isProtectedByFriendlyBlocker(friendly, 0, WOOD_TEN)).toBe(false);
  });

  it('protects nobody when the setting is off, nor a seat above two points, nor the mover', () => {
    const unfriendly = withBuilding(makeMainPhase(0), 1, CORNER_OF_BRICK_ORE_WOOD);
    expect(isProtectedByFriendlyBlocker(unfriendly, 0, BRICK_EIGHT)).toBe(false);
    const friendly = withBuilding(
      makeMainPhase(0, { friendlyBlocker: true }),
      1,
      CORNER_OF_BRICK_ORE_WOOD,
      'city',
    );
    expect(isProtectedByFriendlyBlocker(friendly, 0, BRICK_EIGHT)).toBe(true);
    expect(isProtectedByFriendlyBlocker(withBuilding(friendly, 1, 30), 0, BRICK_EIGHT)).toBe(false);
    expect(isProtectedByFriendlyBlocker(friendly, 1, BRICK_EIGHT)).toBe(false);
  });

  it('lifts when every tile the blocker could reach is protected', () => {
    const narrow = withTwoLandTiles(makeMainPhase(0, { friendlyBlocker: true }));
    expect(
      isProtectedByFriendlyBlocker(
        withBuilding(narrow, 1, CORNER_OF_BRICK_ORE_WOOD),
        0,
        BRICK_EIGHT,
      ),
    ).toBe(true);
    expect(
      isProtectedByFriendlyBlocker(
        withBuilding(narrow, 1, CORNER_OF_BRICK_AND_WOOD),
        0,
        BRICK_EIGHT,
      ),
    ).toBe(false);
  });
});

function readyToSteal(): GameState {
  const beside = withHand(withBuilding(makeMainPhase(0), 2, 1), 2, { ore: 1, wool: 1 });
  return act(afterSeven(beside), 0, {
    type: 'move-blocker',
    blocker: 'blocker',
    tile: BRICK_EIGHT,
  });
}

describe('stealing', () => {
  it('takes the card the server drew from the victim', () => {
    const robbed = act(
      readyToSteal(),
      0,
      { type: 'steal', victim: 2 },
      { stolenCards: [{ victim: 2, card: 'wool' }] },
    );
    expect([robbed.seats[0]?.hand, robbed.seats[2]?.hand, robbed.phase, robbed.pending]).toEqual([
      { wool: 1 },
      { ore: 1 },
      'main',
      [],
    ]);
  });

  it('refuses a seat not offered and a seat that owes no steal', () => {
    expect(refusalOf(readyToSteal(), 0, { type: 'steal', victim: 1 })).toBe('invalid-steal-target');
    expect(refusalOf(readyToSteal(), 2, { type: 'steal', victim: 0 })).toBe('nothing-to-decide');
  });

  it('cannot apply a draw that names another victim or a card the victim lacks', () => {
    const ready = readyToSteal();
    const steal = (outcome: Parameters<typeof makeRecord>[3]): unknown =>
      reduceRecord(
        ready,
        makeRecord(ready, { kind: 'seat', seat: 0 }, { type: 'steal', victim: 2 }, outcome),
      );
    expect(() => steal({ stolenCards: [{ victim: 1, card: 'ore' }] })).toThrow(
      new IllegalStateError('Record 3 steals no card seat 2 holds'),
    );
    expect(() => steal({ stolenCards: [{ victim: 2, card: 'brick' }] })).toThrow(IllegalStateError);
  });
});
