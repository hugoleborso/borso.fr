import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import { describe, expect, it, vi } from 'vitest';
import {
  type BoardAddress,
  type BoardTarget,
  decideTap,
  decideTapOn,
  isActivationKey,
  keyOfAddress,
  listBoardTargets,
  readReach,
  routeTap,
  selectChosenSpot,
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
  { type: 'play-progress-card', card: { kind: 'spy', victim: 1 } },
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
      expect(readReach(action)).toEqual({
        kind: 'spot',
        type: action.type,
        address: VERTEX_ONE,
      });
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

function reachOfProgressCard(card: Extract<Action, { type: 'play-progress-card' }>['card']) {
  return readReach({ type: 'play-progress-card', card });
}

describe('readReach of a progress card', () => {
  it('points a card at the corner, tile or edge it plays on, and keeps the rest off the board', () => {
    expect(reachOfProgressCard({ kind: 'free-city-wall', vertex: 1 })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: VERTEX_ONE,
    });
    expect(reachOfProgressCard({ kind: 'cheaper-city', vertex: 1 })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: VERTEX_ONE,
    });
    for (const card of [
      { kind: 'blocker-sweep', tile: 4 },
      { kind: 'place-merchant', tile: 4 },
    ] as const) {
      expect(reachOfProgressCard(card)).toEqual({
        kind: 'spot',
        type: 'play-progress-card',
        address: { kind: 'tile', tile: 4 },
      });
    }
    expect(reachOfProgressCard({ kind: 'remove-road', edge: 6 })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: { kind: 'edge', edge: 6 },
    });
    expect(reachOfProgressCard({ kind: 'sabotage' })).toEqual({ kind: 'none' });
  });

  it('aims a defender card at the defender, and a swap or a pair of promotions as a move', () => {
    expect(reachOfProgressCard({ kind: 'displace-defender', defender: 7 })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: { kind: 'vertex', vertex: 7 },
    });
    expect(reachOfProgressCard({ kind: 'free-promotions', defenders: [7] })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: { kind: 'vertex', vertex: 7 },
    });
    expect(reachOfProgressCard({ kind: 'free-promotions', defenders: [7, 9] })).toEqual({
      kind: 'move',
      type: 'play-progress-card',
      move: {
        from: { kind: 'vertex', vertex: 7 },
        to: { kind: 'vertex', vertex: 9 },
      },
    });
    expect(reachOfProgressCard({ kind: 'swap-number-tokens', tiles: [3, 8] })).toEqual({
      kind: 'move',
      type: 'play-progress-card',
      move: { from: { kind: 'tile', tile: 3 }, to: { kind: 'tile', tile: 8 } },
    });
    expect(
      [[], [1, 2, 3]].map((defenders) =>
        reachOfProgressCard({ kind: 'free-promotions', defenders }),
      ),
    ).toEqual([{ kind: 'none' }, { kind: 'none' }]);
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

  it('marks a spot that also starts a move instead of listing it twice', () => {
    const targets = listBoardTargets(
      [
        { type: 'promote-defender', vertex: 2 },
        { type: 'move-defender', from: 2, to: 5 },
      ],
      null,
      null,
    );
    expect(
      targets.map((target) => [keyOfAddress(target.address), target.role, target.canStartMove]),
    ).toEqual([['vertex:2', 'spot', true]]);
  });

  it('shows only the action types the screen asks for', () => {
    const targets = listBoardTargets(legal, new Set(['place-road']), null);
    expect(targets.map((target) => keyOfAddress(target.address))).toEqual(['edge:3']);
  });

  it('lists the piece in progress and its destinations', () => {
    const targets = listBoardTargets(legal, null, VERTEX_TWO);
    expect(targets.map((target) => [keyOfAddress(target.address), target.role])).toEqual([
      ['vertex:2', 'move-in-progress'],
      ['vertex:5', 'move-destination'],
      ['vertex:6', 'move-destination'],
    ]);
    expect(listBoardTargets(legal, null, VERTEX_ONE)).toEqual([]);
  });
});

function makeTarget(overrides: Partial<BoardTarget> & Pick<BoardTarget, 'actions'>): BoardTarget {
  return {
    address: VERTEX_ONE,
    role: 'spot',
    labelType: 'place-city',
    canStartMove: false,
    ...overrides,
  };
}

describe('decideTap', () => {
  it('asks before a placement, even the only one of its spot, except to plan it', () => {
    const target = makeTarget({ actions: [{ type: 'place-road', edge: 3 }] });
    expect(decideTap(target)).toEqual({ kind: 'choose', target });
    expect(decideTap(target, 'hint')).toEqual({ kind: 'choose', target });
    expect(decideTap(target, 'plan')).toEqual({ kind: 'act', action: target.actions[0] });
    expect(decideTapOn(target, 'plan')).toEqual({ kind: 'act', action: target.actions[0] });
  });

  it('plays the only action on a target', () => {
    const action: Action = { type: 'chase-blocker', defender: 3 };
    expect(decideTap(makeTarget({ actions: [action] }))).toEqual({
      kind: 'act',
      action,
    });
    const empty = makeTarget({ actions: [] });
    expect(decideTap(empty)).toEqual({ kind: 'choose', target: empty });
  });

  it('asks before any move of the robber or the pirate, whatever the manner', () => {
    const moves: readonly Action[] = [
      { type: 'move-blocker', blocker: 'blocker', tile: 3 },
      { type: 'move-blocker', blocker: 'pirate', tile: 3 },
      { type: 'play-progress-card', card: { kind: 'blocker-sweep', tile: 3 } },
    ];
    for (const action of moves) {
      const target = makeTarget({ actions: [action] });
      for (const manner of ['hint', 'place', 'plan'] as const) {
        expect(decideTap(target, manner)).toEqual({ kind: 'choose', target });
      }
    }
  });

  it('asks before a card places the merchant, a wall or a city, and plays the others at once', () => {
    const placing: readonly ProgressCardPlay[] = [
      { kind: 'place-merchant', tile: 3 },
      { kind: 'free-city-wall', vertex: 1 },
      { kind: 'cheaper-city', vertex: 1 },
    ];
    for (const card of placing) {
      const target = makeTarget({ actions: [{ type: 'play-progress-card', card }] });
      expect(decideTap(target)).toEqual({ kind: 'choose', target });
    }
    const removal: Action = { type: 'play-progress-card', card: { kind: 'remove-road', edge: 6 } };
    expect(decideTap(makeTarget({ actions: [removal] }))).toEqual({ kind: 'act', action: removal });
  });

  it('asks for a choice when a target carries several actions', () => {
    const actions: Action[] = [
      { type: 'place-city', vertex: 1 },
      { type: 'build-city-wall', vertex: 1 },
    ];
    const target = makeTarget({ actions });
    expect(decideTap(target)).toEqual({ kind: 'choose', target });
    const defended = makeTarget({
      actions: [
        { type: 'activate-defender', vertex: 1 },
        { type: 'promote-defender', vertex: 1 },
      ],
    });
    expect(decideTap(defended)).toEqual({ kind: 'choose', target: defended });
  });

  it('asks for a choice on a spot that is also the start of a move', () => {
    const promote: Action = { type: 'promote-defender', vertex: 1 };
    const target = makeTarget({ actions: [promote], canStartMove: true });
    expect(decideTap(target)).toEqual({ kind: 'choose', target });
  });

  it('starts a move on a source, finishes it on a destination and cancels it on the source', () => {
    const move: Action = { type: 'move-defender', from: 1, to: 2 };
    const source = makeTarget({ actions: [move], role: 'move-source' });
    const moving = makeTarget({ actions: [move], role: 'move-in-progress' });
    const destination = makeTarget({
      actions: [move],
      role: 'move-destination',
      address: VERTEX_TWO,
    });
    expect(decideTap(source)).toEqual({
      kind: 'start-move',
      from: VERTEX_ONE,
    });
    expect(decideTap(destination)).toEqual({
      kind: 'act',
      action: move,
    });
    expect(decideTap(moving)).toEqual({ kind: 'cancel-move' });
    expect(decideTapOn(source)).toEqual({
      kind: 'start-move',
      from: VERTEX_ONE,
    });
    expect(decideTapOn(null)).toEqual({ kind: 'let-go' });
  });
});

describe('routeTap', () => {
  it('hands each outcome to its own handler a tap on nothing included', () => {
    const handlers = {
      act: vi.fn(),
      choose: vi.fn(),
      startMove: vi.fn(),
      cancelMove: vi.fn(),
      letGo: vi.fn(),
    };
    const action: Action = { type: 'end-turn' };
    routeTap({ kind: 'act', action }, handlers);
    const target = makeTarget({ actions: [action] });
    routeTap({ kind: 'choose', target }, handlers);
    routeTap({ kind: 'start-move', from: VERTEX_ONE }, handlers);
    routeTap({ kind: 'cancel-move' }, handlers);
    routeTap({ kind: 'let-go' }, handlers);
    expect(handlers.act).toHaveBeenCalledWith(action);
    expect(handlers.choose).toHaveBeenCalledWith(target);
    expect(handlers.startMove).toHaveBeenCalledWith(VERTEX_ONE);
    expect(handlers.cancelMove).toHaveBeenCalledTimes(1);
    expect(handlers.letGo).toHaveBeenCalledTimes(1);
  });
});

describe('selectChosenSpot', () => {
  const choice = makeTarget({ actions: [], address: VERTEX_TWO });
  const road: Action = { type: 'place-road', edge: 3 };

  it('puts the piece that moves first, then the spot of an open choice, then the waiting action', () => {
    expect(selectChosenSpot(VERTEX_ONE, choice, road)).toEqual(VERTEX_ONE);
    expect(selectChosenSpot(null, choice, road)).toEqual(VERTEX_TWO);
    expect(selectChosenSpot(null, null, road)).toEqual({ kind: 'edge', edge: 3 });
    expect(selectChosenSpot(null, null, null)).toBeNull();
  });

  it('points a waiting move at where it goes, and a waiting action off the board at nothing', () => {
    expect(selectChosenSpot(null, null, { type: 'move-ship', from: 1, to: 2 })).toEqual({
      kind: 'edge',
      edge: 2,
    });
    expect(selectChosenSpot(null, null, { type: 'roll' })).toBeNull();
  });
});

describe('isActivationKey', () => {
  it('activates a target with Enter or Space only', () => {
    expect(['Enter', ' ', 'Tab'].map(isActivationKey)).toEqual([true, true, false]);
  });
});
