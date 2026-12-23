import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { drawFrom, inSetup, viewOf } from './bot-game.test-utils';
import { chooseCasualMove } from './casual-bot.core';

const NO_NOISE = (): number => 0;
const WHEAT_SIX = 23;

function rollPhase(state: GameState, seat: number): GameState {
  return {
    ...state,
    phase: 'roll',
    turn: { seat, number: 3, hasRolled: false, buildWindow: null },
  };
}

function takeGold(resource: 'wheat' | 'ore'): Action {
  return { type: 'choose-gold', resources: { [resource]: 2 } };
}

// @FollowsBlueprint test-pure-unit
describe('chooseCasualMove', () => {
  it('sets its first settlement on the corner of best harvest', () => {
    const chosen = chooseCasualMove(viewOf(inSetup(makeMainPhase(0)), 0), 'merchant', NO_NOISE);
    expect(chosen).toEqual({ type: 'place-settlement', vertex: 30 });
  });

  it('breaks a tie of harvest score by its greedy value, and lays its setup road', () => {
    const taken = withBuilding(inSetup(makeMainPhase(0)), 1, 30);
    expect(chooseCasualMove(viewOf(taken, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'place-settlement',
      vertex: 43,
    });
    const placed: GameState = {
      ...withBuilding(inSetup(makeMainPhase(0)), 0, 43),
      setup: { order: [0, 1, 1, 0], step: 0, awaiting: 'road', lastBuilding: 43 },
    };
    expect(chooseCasualMove(viewOf(placed, 0), 'merchant', NO_NOISE)?.type).toBe('place-road');
  });

  it('lays a setup road even when no road raises its position', () => {
    const settled = [30, 51, 1].reduce(
      (placed, corner, index) => withBuilding(placed, index + 1, corner),
      withRoads(withBuilding(withBuilding(inSetup(makeMainPhase(0)), 0, 43), 0, 41), 0, [56]),
    );
    const placed: GameState = {
      ...settled,
      setup: { order: [1, 2, 3, 0, 0, 3, 2, 1], step: 4, awaiting: 'road', lastBuilding: 41 },
    };
    const roads = viewOf(placed, 0).legalActions;
    expect(roads.every((action) => action.type === 'place-road')).toBe(true);
    expect(roads).toContainEqual(chooseCasualMove(viewOf(placed, 0), 'cautious', NO_NOISE));
  });

  it('builds a city rather than a settlement when it can afford one of them', () => {
    const table = withRoads(withBuilding(makeMainPhase(0), 0, 30), 0, [49, 50]);
    const ready = withHand(table, 0, { wheat: 2, ore: 3, wood: 1, brick: 1, wool: 1 });
    expect(chooseCasualMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'place-city',
      vertex: 30,
    });
  });

  it('trades with the bank when the trade unlocks its city', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 2, wood: 4 });
    expect(chooseCasualMove(viewOf(ready, 0), 'builder', NO_NOISE)).toEqual({
      type: 'trade-with-bank',
      give: { wood: 4 },
      receive: { ore: 1 },
    });
  });

  it('ends its turn when no move is worth more than the position', () => {
    const idle = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wood: 1 });
    expect(chooseCasualMove(viewOf(idle, 0), 'merchant', NO_NOISE)).toEqual({ type: 'end-turn' });
  });

  it('plays a knight before rolling when the blocker sits on its tile', () => {
    const holding = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 30), 0, { knight: 1 });
    const blocked = rollPhase({ ...holding, blocker: WHEAT_SIX }, 0);
    expect(chooseCasualMove(viewOf(blocked, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    expect(chooseCasualMove(viewOf(rollPhase(holding, 0), 0), 'merchant', NO_NOISE)).toEqual({
      type: 'roll',
    });
  });

  it('plays the knight among its cards only for a blocker on one of its own buildings', () => {
    const cards = { 'road-building': 1, knight: 1 };
    const spread = withBuilding(withBuilding(makeMainPhase(0), 0, 30), 0, 0);
    const blocked = rollPhase({ ...withDevelopmentCards(spread, 0, cards), blocker: WHEAT_SIX }, 0);
    expect(chooseCasualMove(viewOf(blocked, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    const theirs = withBuilding(withBuilding(makeMainPhase(0), 1, 30), 0, 0);
    const notMine = rollPhase({ ...withDevelopmentCards(theirs, 0, cards), blocker: WHEAT_SIX }, 0);
    expect(chooseCasualMove(viewOf(notMine, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
  });

  it('ignores a blocker on its desert corner', () => {
    const holding = withDevelopmentCards(withBuilding(makeMainPhase(0), 0, 25), 0, { knight: 1 });
    expect(chooseCasualMove(viewOf(rollPhase(holding, 0), 0), 'merchant', NO_NOISE)).toEqual({
      type: 'roll',
    });
  });

  it('fixes the dice before rolling when a total harvests its buildings twice', () => {
    const view = viewOf(rollPhase(withBuilding(makeMainPhase(0), 0, 30, 'city'), 0), 0);
    const chosen: Action = {
      type: 'play-progress-card',
      card: { kind: 'choose-dice', dice: [3, 3] },
    };
    expect(
      chooseCasualMove({ ...view, legalActions: [{ type: 'roll' }, chosen] }, 'merchant', NO_NOISE),
    ).toEqual(chosen);
  });

  it('plays a knight before rolling when it takes the largest army', () => {
    const holding = changeSeat(withDevelopmentCards(makeMainPhase(0), 0, { knight: 1 }), 0, {
      playedKnights: 2,
    });
    const army = rollPhase(holding, 0);
    expect(chooseCasualMove(viewOf(army, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
    const held = changeSeat({ ...army, awards: { ...army.awards, largestArmy: 1 } }, 1, {
      playedKnights: 3,
    });
    expect(chooseCasualMove(viewOf(held, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const owned = { ...army, awards: { ...army.awards, largestArmy: 0 } };
    expect(chooseCasualMove(viewOf(owned, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const early = changeSeat(army, 0, { playedKnights: 1 });
    expect(chooseCasualMove(viewOf(early, 0), 'merchant', NO_NOISE)).toEqual({ type: 'roll' });
    const beaten = changeSeat({ ...army, awards: { ...army.awards, largestArmy: 1 } }, 1, {
      playedKnights: 2,
    });
    expect(chooseCasualMove(viewOf(beaten, 0), 'merchant', NO_NOISE)).toEqual({
      type: 'play-development-card',
      card: { kind: 'knight' },
    });
  });

  it('chooses nothing in a roll phase that is not its own', () => {
    expect(
      chooseCasualMove(viewOf(rollPhase(makeMainPhase(0), 0), 1), 'merchant', NO_NOISE),
    ).toBeNull();
  });

  it('votes done in a live rush when nothing is worth building, then rests', () => {
    const rush = makeRushGame();
    expect(chooseCasualMove(viewOf(rush, 1), 'merchant', NO_NOISE)).toEqual({ type: 'vote-done' });
    const voted = { ...rush, rush: { ...rush.rush, votedDone: [1] } };
    expect(chooseCasualMove(viewOf(voted, 1), 'merchant', NO_NOISE)).toBeNull();
  });

  it('breaks a tie between equal moves with the draw, and keeps the first without one', () => {
    const view = {
      ...viewOf(makeMainPhase(0), 0),
      legalActions: [takeGold('wheat'), takeGold('ore')],
    };
    expect(chooseCasualMove(view, 'merchant', NO_NOISE)).toEqual(takeGold('wheat'));
    expect(chooseCasualMove(view, 'merchant', drawFrom([0, 0.9]))).toEqual(takeGold('ore'));
  });

  it('ends its turn rather than play a move the position does not value', () => {
    const idle = viewOf(withHand(makeMainPhase(0), 0, {}), 0);
    const listed: Action[] = [{ type: 'steal', victim: 1 }, ...idle.legalActions];
    expect(chooseCasualMove({ ...idle, legalActions: listed }, 'merchant', NO_NOISE)).toEqual({
      type: 'end-turn',
    });
    expect(chooseCasualMove({ ...idle, legalActions: [] }, 'merchant', NO_NOISE)).toBeNull();
  });
});
