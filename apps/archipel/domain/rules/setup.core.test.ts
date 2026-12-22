import { describe, expect, it } from 'vitest';
import type { GameState, SeatController } from '../game-state.types';
import {
  act,
  getEdgeBetween,
  happen,
  makeLobby,
  MOMENT,
  refusalOf,
} from './game-fixture.test-utils';
import { listSnakeOrder, selectSetupSeat } from './setup.core';

const HUMANS: SeatController[] = [
  { kind: 'human' },
  { kind: 'bot', profile: { level: 'casual', style: 'builder' } },
  { kind: 'human' },
  { kind: 'human' },
];

const SETUP_SPOTS: readonly (readonly [number, number])[] = [
  [30, 29],
  [12, 11],
  [41, 42],
  [3, 2],
  [21, 18],
  [46, 43],
  [36, 37],
  [8, 7],
];

function startSetup(firstSeat = 1, turnTimerSeconds: number | null = null): GameState {
  return happen(
    makeLobby({ turnTimerSeconds }),
    { type: 'game-started', roster: HUMANS },
    { firstSeat },
  );
}

function placePair(state: GameState, index: number): GameState {
  const [vertex, toward] = SETUP_SPOTS[index] ?? [0, 1];
  const seat = selectSetupSeat(state);
  const settled = act(state, seat, { type: 'place-settlement', vertex });
  return act(settled, seat, { type: 'place-road', edge: getEdgeBetween(settled, vertex, toward) });
}

// @FollowsBlueprint test-pure-unit
describe('listSnakeOrder', () => {
  it('goes round from the first seat and back in reverse', () => {
    expect(listSnakeOrder(4, 1)).toEqual([1, 2, 3, 0, 0, 3, 2, 1]);
    expect(listSnakeOrder(2, 0)).toEqual([0, 1, 1, 0]);
  });
});

describe('setup', () => {
  it('waits for the first seat the server drew to place a settlement', () => {
    const setup = startSetup();
    expect([setup.phase, setup.setup, selectSetupSeat(setup)]).toEqual([
      'setup',
      { order: [1, 2, 3, 0, 0, 3, 2, 1], step: 0, awaiting: 'settlement', lastBuilding: null },
      1,
    ]);
  });

  it('refuses a seat out of order and a road before the settlement', () => {
    const setup = startSetup();
    expect(refusalOf(setup, 2, { type: 'place-settlement', vertex: 30 })).toBe('not-your-turn');
    expect(refusalOf(setup, 1, { type: 'place-road', edge: 37 })).toBe('wrong-phase');
  });

  it('places a settlement free, then waits for a road that touches it', () => {
    const settled = act(startSetup(), 1, { type: 'place-settlement', vertex: 30 });
    expect([settled.buildings, settled.setup?.awaiting, settled.setup?.lastBuilding]).toEqual([
      [{ vertex: 30, seat: 1, kind: 'settlement' }],
      'road',
      30,
    ]);
    expect([settled.seats[1]?.hand, settled.seats[1]?.supply.settlements]).toEqual([{}, 4]);
    expect(refusalOf(settled, 1, { type: 'place-settlement', vertex: 12 })).toBe('wrong-phase');
    expect(
      refusalOf(settled, 1, { type: 'place-road', edge: getEdgeBetween(settled, 12, 11) }),
    ).toBe('not-connected-to-network');
    expect(refusalOf(settled, 1, { type: 'place-road', edge: 999 })).toBe('spot-not-legal');
  });

  it('holds the distance rule between setup settlements', () => {
    const first = placePair(startSetup(), 0);
    expect(refusalOf(first, 2, { type: 'place-settlement', vertex: 29 })).toBe('distance-rule');
  });

  it('passes to the next seat once the road is down', () => {
    const first = placePair(startSetup(), 0);
    expect([first.roads, first.setup?.step, first.setup?.awaiting, selectSetupSeat(first)]).toEqual(
      [[{ edge: getEdgeBetween(first, 30, 29), seat: 1 }], 1, 'settlement', 2],
    );
    expect(first.seats[1]?.supply.roads).toBe(14);
  });

  it('gives one card per resource tile beside the second settlement only', () => {
    const fourth = [0, 1, 2, 3].reduce(placePair, startSetup());
    expect(fourth.seats.map((current) => current.hand)).toEqual([{}, {}, {}, {}]);
    const fifth = act(fourth, 0, { type: 'place-settlement', vertex: 21 });
    expect([fifth.seats[0]?.hand, fifth.bank.brick, fifth.bank.wool]).toEqual([
      { brick: 1, wool: 2 },
      18,
      17,
    ]);
  });

  it('gives no more starting cards than the bank holds', () => {
    const fourth = [0, 1, 2, 3].reduce(placePair, startSetup());
    const short = act({ ...fourth, bank: { ...fourth.bank, wool: 1 } }, 0, {
      type: 'place-settlement',
      vertex: 21,
    });
    expect(short.seats[0]?.hand).toEqual({ brick: 1, wool: 1 });
  });

  it('starts the first turn with the first seat once every seat placed twice', () => {
    const done = SETUP_SPOTS.reduce((state, _, index) => placePair(state, index), startSetup());
    expect([done.phase, done.setup, done.turn]).toEqual([
      'roll',
      null,
      { seat: 1, number: 1, hasRolled: false, buildWindow: null },
    ]);
    expect(done.buildings).toHaveLength(8);
  });

  it('gives each placing seat the turn timer when the table plays with one', () => {
    const setup = startSetup(1, 60);
    expect(setup.deadlines).toEqual([
      { kind: 'turn-timer', seat: 1, at: '2026-12-20T10:01:00.000Z' },
    ]);
    expect(placePair(setup, 0).deadlines).toEqual([
      { kind: 'turn-timer', seat: 2, at: '2026-12-20T10:01:00.000Z' },
    ]);
    const done = SETUP_SPOTS.reduce((state, _, index) => placePair(state, index), setup);
    expect(done.deadlines).toEqual([
      { kind: 'turn-timer', seat: 1, at: '2026-12-20T10:01:00.000Z' },
    ]);
    expect(MOMENT).toBe('2026-12-20T10:00:00.000Z');
  });
});
