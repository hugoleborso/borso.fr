import type { Action } from '@domain/action.types';
import { describe, expect, it, vi } from 'vitest';
import {
  type BoardAddress,
  type BoardTarget,
  decideTap,
  decideTapOn,
  isActivationKey,
  keyOfAddress,
  listBoardTargets,
  readHeldMove,
  readReach,
  readTargetLabelKey,
  routeTap,
} from './board-targets.core';

const VERTEX_ACTIONS: readonly Action[] = [
  { type: 'place-settlement', vertex: 1 },
  { type: 'place-city', vertex: 1 },
  { type: 'build-city-wall', vertex: 1 },
  { type: 'build-defender', vertex: 1 },
  { type: 'activate-defender', vertex: 1 },
  { type: 'promote-defender', vertex: 1 },
  { type: 'choose-pillaged-city', vertex: 1 },
  { type: 'remove-defender', vertex: 1 },
  { type: 'place-deserted-defender', vertex: 1 },
  { type: 'chase-blocker', defender: 1 },
  { type: 'relocate-defender', to: 1 },
];

const OFF_BOARD_ACTIONS: readonly Action[] = [
  { type: 'buy-development-card' },
  { type: 'play-development-card', card: { kind: 'knight' } },
  { type: 'roll' },
  { type: 'discard', cards: {} },
  { type: 'steal', victim: 1 },
  { type: 'offer-trade', give: {}, receive: {}, recipients: [1] },
  { type: 'answer-trade', offer: 1, answer: { kind: 'accept' } },
  { type: 'confirm-trade', offer: 1, partner: 1 },
  { type: 'withdraw-trade', offer: 1 },
  { type: 'trade-with-bank', give: {}, receive: {} },
  { type: 'end-turn' },
  { type: 'pass-build-window' },
  { type: 'vote-done' },
  { type: 'choose-gold', resources: {} },
  { type: 'improve-city', track: 'science' },
  { type: 'play-progress-card', card: { kind: 'double-wheat' } },
  { type: 'discard-progress-card', card: 'spy' },
  { type: 'choose-aqueduct-resource', resource: 'ore' },
  { type: 'choose-progress-reward', track: 'trade' },
  { type: 'give-commodity', commodity: 'coin' },
  { type: 'give-cards', cards: {} },
  { type: 'take-cards', cards: {} },
  { type: 'take-progress-card', card: 'spy' },
  { type: 'relocate-defender', to: null },
];

const VERTEX_ONE: BoardAddress = { kind: 'vertex', vertex: 1 };
const VERTEX_TWO: BoardAddress = { kind: 'vertex', vertex: 2 };

// @FollowsBlueprint test-exhaustive-domain
describe('readReach', () => {
  it('points every corner action at its corner', () => {
    for (const action of VERTEX_ACTIONS) {
      expect(readReach(action)).toEqual({ kind: 'spot', type: action.type, address: VERTEX_ONE });
    }
  });

  it('points road and ship placements at their edge and a blocker move at its tile', () => {
    expect(readReach({ type: 'place-road', edge: 4 })).toEqual({
      kind: 'spot',
      type: 'place-road',
      address: { kind: 'edge', edge: 4 },
    });
    expect(readReach({ type: 'place-ship', edge: 5 })).toEqual({
      kind: 'spot',
      type: 'place-ship',
      address: { kind: 'edge', edge: 5 },
    });
    expect(readReach({ type: 'move-blocker', blocker: 'blocker', tile: 7 })).toEqual({
      kind: 'spot',
      type: 'move-blocker',
      address: { kind: 'tile', tile: 7 },
    });
  });

  it('reads a ship move and a defender move as a move from one place to another', () => {
    expect(readReach({ type: 'move-ship', from: 1, to: 2 })).toEqual({
      kind: 'move',
      type: 'move-ship',
      move: { from: { kind: 'edge', edge: 1 }, to: { kind: 'edge', edge: 2 } },
    });
    for (const type of ['move-defender', 'displace-defender'] as const) {
      expect(readReach({ type, from: 1, to: 2 })).toEqual({
        kind: 'move',
        type,
        move: { from: VERTEX_ONE, to: VERTEX_TWO },
      });
    }
  });

  it('keeps every other action off the board', () => {
    for (const action of OFF_BOARD_ACTIONS) expect(readReach(action)).toEqual({ kind: 'none' });
  });
});

describe('keyOfAddress', () => {
  it('names each address by its kind and identifier', () => {
    expect([
      keyOfAddress(VERTEX_ONE),
      keyOfAddress({ kind: 'edge', edge: 3 }),
      keyOfAddress({ kind: 'tile', tile: 4 }),
    ]).toEqual(['vertex:1', 'edge:3', 'tile:4']);
  });
});

describe('listBoardTargets', () => {
  const legal: readonly Action[] = [
    { type: 'place-city', vertex: 1 },
    { type: 'build-city-wall', vertex: 1 },
    { type: 'place-road', edge: 3 },
    { type: 'move-defender', from: 2, to: 5 },
    { type: 'move-defender', from: 2, to: 6 },
    { type: 'end-turn' },
  ];

  it('groups the actions on one place into one target and lists move sources', () => {
    const targets = listBoardTargets(legal, null, null);
    expect(targets.map((target) => [keyOfAddress(target.address), target.role])).toEqual([
      ['vertex:1', 'spot'],
      ['edge:3', 'spot'],
      ['vertex:2', 'move-source'],
    ]);
    expect(targets[0]?.actions).toHaveLength(2);
    expect(targets[0]?.labelType).toBe('place-city');
    expect(targets[2]?.actions).toHaveLength(2);
  });

  it('shows only the action types the screen asks for', () => {
    const targets = listBoardTargets(legal, new Set(['place-road']), null);
    expect(targets.map((target) => keyOfAddress(target.address))).toEqual(['edge:3']);
  });

  it('lists the destinations of the move in progress', () => {
    const targets = listBoardTargets(legal, null, VERTEX_TWO);
    expect(targets.map((target) => [keyOfAddress(target.address), target.role])).toEqual([
      ['vertex:5', 'move-destination'],
      ['vertex:6', 'move-destination'],
    ]);
    expect(listBoardTargets(legal, null, VERTEX_ONE)).toEqual([]);
  });
});

function makeTarget(overrides: Partial<BoardTarget> & Pick<BoardTarget, 'actions'>): BoardTarget {
  return { address: VERTEX_ONE, role: 'spot', labelType: 'place-city', ...overrides };
}

describe('readTargetLabelKey', () => {
  it('names a spot and a move source by their action and a destination as a move', () => {
    expect(readTargetLabelKey(makeTarget({ actions: [] }))).toBe('board.target.place-city');
    expect(
      readTargetLabelKey(makeTarget({ actions: [], role: 'move-source', labelType: 'move-ship' })),
    ).toBe('board.target.move-ship');
    expect(readTargetLabelKey(makeTarget({ actions: [], role: 'move-destination' }))).toBe(
      'board.moveTo',
    );
  });
});

describe('decideTap', () => {
  it('plays the only action on a target', () => {
    const action: Action = { type: 'place-road', edge: 3 };
    expect(decideTap(makeTarget({ actions: [action] }), null)).toEqual({ kind: 'act', action });
    expect(decideTap(makeTarget({ actions: [] }), null)).toEqual({ kind: 'choose', actions: [] });
  });

  it('asks for a choice when a target carries several actions', () => {
    const actions: Action[] = [
      { type: 'place-city', vertex: 1 },
      { type: 'build-city-wall', vertex: 1 },
    ];
    expect(decideTap(makeTarget({ actions }), null)).toEqual({ kind: 'choose', actions });
  });

  it('starts a move on a source, finishes it on a destination and cancels it on the source', () => {
    const move: Action = { type: 'move-defender', from: 1, to: 2 };
    const source = makeTarget({ actions: [move], role: 'move-source' });
    const destination = makeTarget({
      actions: [move],
      role: 'move-destination',
      address: VERTEX_TWO,
    });
    expect(decideTap(source, null)).toEqual({ kind: 'start-move', from: VERTEX_ONE });
    expect(decideTap(destination, VERTEX_ONE)).toEqual({ kind: 'act', action: move });
    expect(decideTap(source, VERTEX_ONE)).toEqual({ kind: 'cancel-move' });
    expect(decideTapOn(source, null)).toEqual({ kind: 'start-move', from: VERTEX_ONE });
    expect(decideTapOn(null, null)).toBeNull();
  });
});

describe('routeTap', () => {
  it('hands each outcome to its own handler and ignores a tap on nothing', () => {
    const handlers = { act: vi.fn(), choose: vi.fn(), startMove: vi.fn(), cancelMove: vi.fn() };
    const action: Action = { type: 'end-turn' };
    routeTap({ kind: 'act', action }, handlers);
    routeTap({ kind: 'choose', actions: [action] }, handlers);
    routeTap({ kind: 'start-move', from: VERTEX_ONE }, handlers);
    routeTap({ kind: 'cancel-move' }, handlers);
    routeTap(null, handlers);
    expect(handlers.act).toHaveBeenCalledWith(action);
    expect(handlers.choose).toHaveBeenCalledWith([action]);
    expect(handlers.startMove).toHaveBeenCalledWith(VERTEX_ONE);
    expect(handlers.cancelMove).toHaveBeenCalledTimes(1);
  });
});

describe('isActivationKey and readHeldMove', () => {
  it('activates a target with Enter or Space only', () => {
    expect(['Enter', ' ', 'Tab'].map(isActivationKey)).toEqual([true, true, false]);
  });

  it('forgets a move once the view moves on to a new revision', () => {
    const held = { revision: 4, from: VERTEX_ONE };
    expect(readHeldMove(held, 4)).toEqual(VERTEX_ONE);
    expect(readHeldMove(held, 5)).toBeNull();
    expect(readHeldMove(null, 4)).toBeNull();
  });
});
