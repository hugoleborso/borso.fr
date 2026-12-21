import type { GameState } from '@domain/game-state.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { describe, expect, it } from 'vitest';
import {
  BOARD_FIXTURE_NAMES,
  buildFixtureView,
  driveFixtureGame,
  hasReached,
  makeFixtureSettings,
  rankCandidates,
  readFixtureName,
  readFixtureStage,
  startFixtureGame,
  stepFixtureGame,
} from './board-fixtures.core';

function startBase(): GameState {
  return startFixtureGame(createInitialState(makeFixtureSettings('base')));
}

function stepUntil(state: GameState, isWanted: (current: GameState) => boolean): GameState {
  let current = state;
  while (!isWanted(current)) {
    const next = stepFixtureGame(current);
    if (next === null) return current;
    current = next;
  }
  return current;
}

// @FollowsBlueprint test-pure-unit
describe('board fixtures', () => {
  it('sets up a classic game on a generated map, seeded by the fixture name', () => {
    expect(makeFixtureSettings('base-sea')).toEqual({
      mode: 'classic',
      expansions: ['sea'],
      dice: 'random',
      mapLayout: 'generated',
      pointTarget: 99,
      friendlyBlocker: false,
      rushClockSeconds: 60,
      turnTimerSeconds: null,
      seatCount: 4,
      mapSeed: 'fixture-base-sea',
    });
  });

  it('seats a human at every seat when the game starts', () => {
    expect(startBase().seats.map((seat) => seat.controller)).toEqual([
      { kind: 'human' },
      { kind: 'human' },
      { kind: 'human' },
      { kind: 'human' },
    ]);
  });

  it('plays only the building and turn actions, never a trade or a card', () => {
    const offered = stepUntil(startBase(), (state) =>
      buildSeatView(state, { kind: 'seat', seat: state.turn?.seat ?? 0 }).legalActions.some(
        (action) => action.type === 'trade-with-bank',
      ),
    );
    const seat = offered.turn?.seat ?? 0;
    const ranked = rankCandidates(offered, seat).map((action) => action.type);
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked).not.toContain('trade-with-bank');
  });

  it('skips an action the rules cannot apply and goes on with the next one', () => {
    const state = driveFixtureGame(makeFixtureSettings('large-sea'), 'midgame');
    expect(state.turn?.number).toBeGreaterThan(54);
  });

  it('knows when the setup and the midgame moments are reached', () => {
    const started = startBase();
    const midgame = driveFixtureGame(makeFixtureSettings('base'), 'midgame');
    const turn = midgame.turn ?? { seat: 0, number: 0, hasRolled: false, buildWindow: null };
    const atRound = (number: number, hasRolled: boolean): GameState => ({
      ...midgame,
      turn: { ...turn, number, hasRolled },
    });
    expect(hasReached(midgame, 'setup', 4)).toBe(false);
    expect(hasReached(started, 'setup', 4)).toBe(false);
    expect(hasReached(started, 'midgame', 4)).toBe(false);
    expect(hasReached(atRound(36, true), 'midgame', 4)).toBe(false);
    expect(hasReached(atRound(37, true), 'midgame', 4)).toBe(true);
    expect(hasReached(atRound(37, false), 'midgame', 4)).toBe(false);
  });

  it('stops the setup fixture when the acting seat chooses its next settlement', () => {
    for (const name of BOARD_FIXTURE_NAMES) {
      const view = buildFixtureView(name, 'setup');
      expect(view.phase).toBe('setup');
      expect(view.buildings.length).toBeGreaterThanOrEqual(3);
      expect(view.harvestHints.filter((hint) => hint.isBest).length).toBeGreaterThan(0);
      expect(view.legalActions.every((action) => action.type === 'place-settlement')).toBe(true);
    }
  });

  it('plays the midgame fixture into the main phase with roads and cities on the board', () => {
    const view = buildFixtureView('base', 'midgame');
    expect(view.phase).toBe('main');
    expect(view.buildings.some((building) => building.kind === 'city')).toBe(true);
    expect(view.roads.length).toBeGreaterThan(view.buildings.length);
  });

  it('puts ships on a sea board and defenders on a cities board', () => {
    expect(buildFixtureView('large-sea', 'midgame').sea?.ships.length).toBeGreaterThan(0);
    expect(buildFixtureView('cities', 'midgame').cities?.defenders.length).toBeGreaterThan(0);
  });

  it('plays the best harvest spot first during the setup', () => {
    const started = startBase();
    const [first] = rankCandidates(started, 0);
    const placed = stepFixtureGame(started);
    expect(first?.type).toBe('place-settlement');
    expect(placed?.buildings).toHaveLength(1);
    expect(placed?.buildings[0]?.vertex).toBe(first?.type === 'place-settlement' && first.vertex);
  });

  it('gives up when no seat can do anything, or when the step budget runs out', () => {
    expect(stepFixtureGame(createInitialState(makeFixtureSettings('base')))).toBeNull();
    expect(driveFixtureGame(makeFixtureSettings('base'), 'midgame', 0).buildings).toHaveLength(0);
    expect(driveFixtureGame(makeFixtureSettings('base'), 'midgame', 1).buildings).toHaveLength(1);
    const shortGame = { ...makeFixtureSettings('base'), pointTarget: 3 };
    expect(driveFixtureGame(shortGame, 'midgame').phase).toBe('finished');
  });

  it('refuses to start a game the rules will not start', () => {
    const started = startFixtureGame(createInitialState(makeFixtureSettings('base')));
    expect(() => startFixtureGame(started)).toThrow(
      new RangeError('The fixture game could not start'),
    );
  });

  it('reads a fixture name and stage from a query value', () => {
    expect([readFixtureName('base-sea'), readFixtureName('moon'), readFixtureName(null)]).toEqual([
      'base-sea',
      null,
      null,
    ]);
    expect([readFixtureStage('setup'), readFixtureStage(null)]).toEqual(['setup', 'midgame']);
  });
});
