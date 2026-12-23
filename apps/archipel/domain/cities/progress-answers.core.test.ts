import { describe, expect, it } from 'vitest';
import type { RandomOutcome } from '../action.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import {
  act,
  getEdgeBetween,
  refusalOf,
  withBuilding,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import {
  CUT_CORNER,
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  SIX_ROAD_PATH,
  withCities,
  withCitiesSeat,
  withDefenders,
  withPath,
  withRoadHolder,
} from './cities-fixture.test-utils';
import type { ProgressCardKind } from './cities.types';
import { requireCities } from './cities-access.core';

function waitOn(state: GameState, decisions: readonly PendingDecision[]): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: decisions };
}

function makeTable(): GameState {
  const built = withBuilding(withBuilding(makeCitiesMain(0), 0, 1), 1, 30, 'city');
  return withRoads(built, 0, [getEdgeBetween(built, 1, 2)]);
}

function makeRolled(): GameState {
  return act(makeCitiesRollPhase(0), 0, { type: 'roll' }, { dice: [6, 4], eventDie: 'barbarians' });
}

function draw(card: ProgressCardKind, seat = 0): RandomOutcome {
  return { progressCards: [{ seat, card }] };
}

// @FollowsBlueprint test-pure-unit
describe('the answers to the progress card decisions', () => {
  it('gives a chosen commodity and gets back the resource the player holds most of', () => {
    const asked = waitOn(
      withHand(withHand(makeTable(), 0, { brick: 1, wool: 2, ore: 2 }), 1, { coin: 1, paper: 1 }),
      [
        { kind: 'give-commodity', seat: 1, to: 0 },
        { kind: 'give-commodity', seat: 2, to: 0 },
      ],
    );
    const given = act(asked, 1, { type: 'give-commodity', commodity: 'coin' });
    expect([given.seats[0]?.hand, given.seats[1]?.hand, given.phase]).toEqual([
      { brick: 1, wool: 1, ore: 2, coin: 1 },
      { paper: 1, wool: 1 },
      'awaiting-decisions',
    ]);
    const last = act(withHand(given, 2, { cloth: 1 }), 2, {
      type: 'give-commodity',
      commodity: 'cloth',
    });
    expect([last.phase, last.pending]).toEqual(['main', []]);
    const emptyHanded = act(withHand(asked, 0, {}), 1, {
      type: 'give-commodity',
      commodity: 'paper',
    });
    expect([emptyHanded.seats[0]?.hand, emptyHanded.seats[1]?.hand]).toEqual([
      { paper: 1 },
      { coin: 1 },
    ]);
    expect([
      refusalOf(asked, 1, { type: 'give-commodity', commodity: 'cloth' }),
      refusalOf(asked, 3, { type: 'give-commodity', commodity: 'coin' }),
      refusalOf(makeTable(), 1, { type: 'give-commodity', commodity: 'coin' }),
      refusalOf(asked, 1, { type: 'give-commodity', commodity: null }),
    ]).toEqual(['invalid-choice', 'nothing-to-decide', 'wrong-phase', 'invalid-choice']);
  });

  it('gives or takes exactly the cards the decision counts, from the hand that holds them', () => {
    const table = withHand(withHand(makeTable(), 1, { ore: 3, wood: 1 }), 0, {});
    const gifts = waitOn(table, [{ kind: 'give-cards', seat: 1, to: 0, count: 2 }]);
    const given = act(gifts, 1, { type: 'give-cards', cards: { ore: 1, wood: 1 } });
    expect([given.seats[0]?.hand, given.seats[1]?.hand, given.phase]).toEqual([
      { ore: 1, wood: 1 },
      { ore: 2 },
      'main',
    ]);
    const taking = waitOn(table, [{ kind: 'take-cards', seat: 0, from: 1, count: 2 }]);
    const taken = act(taking, 0, { type: 'take-cards', cards: { ore: 2 } });
    expect([taken.seats[0]?.hand, taken.seats[1]?.hand]).toEqual([{ ore: 2 }, { ore: 1, wood: 1 }]);
    expect([
      refusalOf(gifts, 1, { type: 'give-cards', cards: { ore: 1 } }),
      refusalOf(gifts, 1, { type: 'give-cards', cards: { wood: 2 } }),
      refusalOf(gifts, 1, { type: 'give-cards', cards: { ore: -1, wood: 3 } }),
      refusalOf(taking, 0, { type: 'take-cards', cards: { wheat: 2 } }),
      refusalOf(taking, 1, { type: 'take-cards', cards: { ore: 2 } }),
    ]).toEqual([
      'invalid-choice',
      'invalid-choice',
      'invalid-choice',
      'invalid-choice',
      'nothing-to-decide',
    ]);
  });

  it('takes one progress card of the seat the player spies on', () => {
    const table = withCitiesSeat(makeTable(), 1, { progressCards: { 'cheap-trades': 1, spy: 1 } });
    const spying = waitOn(table, [{ kind: 'take-progress-card', seat: 0, from: 1 }]);
    const taken = act(spying, 0, { type: 'take-progress-card', card: 'spy' });
    expect([
      taken.cities?.seats[0]?.progressCards,
      taken.cities?.seats[1]?.progressCards,
      taken.phase,
    ]).toEqual([{ spy: 1 }, { 'cheap-trades': 1 }, 'main']);
    expect([
      refusalOf(spying, 0, { type: 'take-progress-card', card: 'sabotage' }),
      refusalOf(spying, 0, { type: 'take-progress-card', card: null }),
    ]).toEqual(['invalid-choice', 'invalid-choice']);
  });

  it('removes a chosen own defender and lets the player place one of its level on a free spot', () => {
    const table = withDefenders(makeTable(), [
      makeDefender(1, 30, { level: 'strong', isActive: true }),
      makeDefender(1, 29),
    ]);
    const deserting = waitOn(table, [{ kind: 'remove-defender', seat: 1, for: 0 }]);
    const removed = act(deserting, 1, { type: 'remove-defender', vertex: 30 });
    expect(removed.cities?.defenders).toEqual([makeDefender(1, 29)]);
    expect(removed.pending).toEqual([
      { kind: 'place-deserted-defender', seat: 0, level: 'strong' },
    ]);
    const placed = act(removed, 0, { type: 'place-deserted-defender', vertex: 2 });
    expect([placed.cities?.defenders, placed.phase]).toEqual([
      [makeDefender(1, 29), makeDefender(0, 2, { level: 'strong' })],
      'main',
    ]);
    expect([
      refusalOf(removed, 0, { type: 'place-deserted-defender', vertex: 14 }),
      refusalOf(removed, 0, { type: 'place-deserted-defender', vertex: 1 }),
      refusalOf(removed, 1, { type: 'place-deserted-defender', vertex: 2 }),
      refusalOf(deserting, 1, { type: 'remove-defender', vertex: 1 }),
    ]).toEqual(['not-connected-to-network', 'spot-taken', 'nothing-to-decide', 'invalid-choice']);
  });

  it('counts the longest road again when a defender deserts and when it is placed', () => {
    const cut = withDefenders(withPath(makeCitiesMain(0), 0, SIX_ROAD_PATH), [
      makeDefender(1, CUT_CORNER),
    ]);
    const deserting = waitOn(cut, [{ kind: 'remove-defender', seat: 1, for: 0 }]);
    const removed = act(deserting, 1, { type: 'remove-defender', vertex: CUT_CORNER });
    expect(removed.awards.longestRoad).toBe(0);
    const held = withPath(withRoadHolder(makeCitiesMain(0), 1), 0, [CUT_CORNER, 15]);
    const placing = waitOn(held, [{ kind: 'place-deserted-defender', seat: 0, level: 'basic' }]);
    const placed = act(placing, 0, { type: 'place-deserted-defender', vertex: CUT_CORNER });
    expect(placed.awards.longestRoad).toBeNull();
  });

  it('loses the deserter when the player has no spot or no spare defender of its level', () => {
    const table = withDefenders(makeTable(), [makeDefender(1, 30)]);
    const nowhere = waitOn({ ...table, roads: [] }, [{ kind: 'remove-defender', seat: 1, for: 0 }]);
    const lost = act(nowhere, 1, { type: 'remove-defender', vertex: 30 });
    expect([lost.cities?.defenders, lost.phase]).toEqual([[], 'main']);
    const crowded = withDefenders(table, [makeDefender(0, 0), makeDefender(0, 1)]);
    const full = act(waitOn(crowded, [{ kind: 'remove-defender', seat: 1, for: 0 }]), 1, {
      type: 'remove-defender',
      vertex: 30,
    });
    expect(full.pending).toEqual([]);
  });

  it('draws the chosen reward after a barbarian tie, then goes on with the roll', () => {
    const rolled = withHand(makeRolled(), 0, {});
    const choosing = waitOn(rolled, [{ kind: 'choose-progress-reward', seat: 0 }]);
    const chosen = act(
      choosing,
      0,
      { type: 'choose-progress-reward', track: 'politics' },
      draw('spy'),
    );
    expect([chosen.cities?.seats[0]?.progressCards, chosen.phase]).toEqual([{ spy: 1 }, 'main']);
    expect(chosen.cities?.progressDecks.politics.spy).toBe(
      (rolled.cities?.progressDecks.politics.spy ?? 0) - 1,
    );
    const choose = (outcome: RandomOutcome) => () =>
      act(choosing, 0, { type: 'choose-progress-reward', track: 'politics' }, outcome);
    expect(choose(draw('spy', 1))).toThrow('draws no reward of politics');
    expect(choose(draw('double-ore'))).toThrow(IllegalStateError);
    expect(
      choose({
        progressCards: [
          { seat: 0, card: 'spy' },
          { seat: 0, card: 'sabotage' },
        ],
      }),
    ).toThrow(IllegalStateError);
    expect(choose({ progressCards: [] })).toThrow(IllegalStateError);
    const empty = withCities(choosing, {
      progressDecks: { ...requireCities(choosing).progressDecks, trade: {} },
    });
    expect(refusalOf(empty, 0, { type: 'choose-progress-reward', track: 'trade' })).toBe(
      'deck-empty',
    );
  });

  it('asks a player over the hand limit to put one progress card back before the roll goes on', () => {
    const full = withCitiesSeat(makeRolled(), 0, { progressCards: { spy: 2, sabotage: 2 } });
    const choosing = waitOn(full, [
      { kind: 'choose-progress-reward', seat: 0 },
      { kind: 'choose-progress-reward', seat: 1 },
    ]);
    const drawn = act(
      choosing,
      0,
      { type: 'choose-progress-reward', track: 'politics' },
      draw('spy'),
    );
    expect(drawn.pending).toEqual([
      { kind: 'choose-progress-reward', seat: 1 },
      { kind: 'discard-progress-card', seat: 0 },
    ]);
    const atLimit = act(
      waitOn(withCitiesSeat(makeRolled(), 0, { progressCards: { spy: 1, sabotage: 2 } }), [
        { kind: 'choose-progress-reward', seat: 0 },
      ]),
      0,
      { type: 'choose-progress-reward', track: 'politics' },
      draw('spy'),
    );
    expect([atLimit.pending, atLimit.phase]).toEqual([[], 'main']);
    const back = act(drawn, 0, { type: 'discard-progress-card', card: 'sabotage' });
    expect([back.cities?.seats[0]?.progressCards, back.phase]).toEqual([
      { spy: 3, sabotage: 1 },
      'awaiting-decisions',
    ]);
    const settled = act({ ...back, pending: [{ kind: 'discard-progress-card', seat: 0 }] }, 0, {
      type: 'discard-progress-card',
      card: 'spy',
    });
    expect([settled.phase, settled.pending]).toEqual(['main', []]);
    expect([
      refusalOf(drawn, 0, { type: 'discard-progress-card', card: 'cheap-trades' }),
      refusalOf(drawn, 0, { type: 'discard-progress-card', card: null }),
    ]).toEqual(['invalid-choice', 'invalid-choice']);
  });
});
