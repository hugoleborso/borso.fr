import type { Action, DevelopmentCardPlay, Refusal } from '@domain/action.types';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  withCities,
  withCitiesSeat,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import {
  IMPROVEMENT_TRACKS,
  type ProgressCardKind,
  type ProgressCardPlay,
} from '@domain/cities/cities.types';
import type { DevelopmentCardKind, GameState } from '@domain/game-state.types';
import {
  changeSeat,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withDevelopmentCards,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import { describe, expect, it } from 'vitest';
import {
  type CardRefusal,
  explainDevelopmentRefusal,
  explainProgressRefusal,
} from './card-refusal.core';

const SEAT = 0;
const VERTEX = 20;
const PLENTY: DevelopmentCardPlay = { kind: 'year-of-plenty', resources: ['ore', 'ore'] };

function viewOf(state: GameState) {
  return buildSeatView(state, { kind: 'seat', seat: SEAT });
}

function holding(state: GameState, kind: DevelopmentCardKind): GameState {
  return withDevelopmentCards(state, SEAT, { [kind]: 1 });
}

function readDevelopment(
  state: GameState,
  card: DevelopmentCardPlay,
): readonly [CardRefusal | null, Refusal | null] {
  const action: Action = { type: 'play-development-card', card };
  return [explainDevelopmentRefusal(viewOf(state), card.kind), refusalOf(state, SEAT, action)];
}

function holdingProgress(state: GameState, kind: ProgressCardKind): GameState {
  return withCitiesSeat(state, SEAT, { progressCards: { [kind]: 1 } });
}

function readProgress(
  state: GameState,
  card: ProgressCardPlay,
): readonly [CardRefusal | null, Refusal | null] {
  const held = holdingProgress(state, card.kind);
  const action: Action = { type: 'play-progress-card', card };
  return [explainProgressRefusal(viewOf(held), card.kind), refusalOf(held, SEAT, action)];
}

// @FollowsBlueprint test-pure-unit
describe('explainDevelopmentRefusal', () => {
  const main = makeMainPhase(SEAT);
  const knight = holding(main, 'knight');

  it('says a kind the player holds none of is not held, whoever has the turn', () => {
    expect(readDevelopment(main, { kind: 'knight' })).toStrictEqual([
      'none-held',
      'card-not-playable',
    ]);
    expect(explainDevelopmentRefusal(viewOf(makeMainPhase(1)), 'victory-point')).toBe('none-held');
    expect(explainDevelopmentRefusal({ ...viewOf(main), ownHand: null }, 'knight')).toBe(
      'none-held',
    );
  });

  it('gives no reason for a held victory point card, which its sentence says is never played', () => {
    expect(explainDevelopmentRefusal(viewOf(holding(main, 'victory-point')), 'victory-point')).toBe(
      null,
    );
  });

  it('names the turn of another player and the wrong moment as the rules do', () => {
    expect(readDevelopment(holding(makeMainPhase(1), 'knight'), { kind: 'knight' })).toStrictEqual([
      'not-your-turn',
      'not-your-turn',
    ]);
    expect(
      readDevelopment({ ...knight, phase: 'awaiting-decisions' }, { kind: 'knight' }),
    ).toStrictEqual(['wrong-phase', 'wrong-phase']);
  });

  it('names a card bought this turn, and only while every one held was bought', () => {
    const { thisTurn } = knight.seats[SEAT]!;
    const bought = changeSeat(knight, SEAT, {
      thisTurn: { ...thisTurn, developmentCardsBought: { knight: 1 } },
    });
    expect(readDevelopment(bought, { kind: 'knight' })).toStrictEqual([
      'bought-this-turn',
      'card-not-playable',
    ]);
    const withOlder = changeSeat(bought, SEAT, { developmentCards: { knight: 2 } });
    expect(readDevelopment(withOlder, { kind: 'knight' })).toStrictEqual([null, null]);
  });

  it('names the card already played this turn, before the roll as after it', () => {
    for (const phase of ['roll', 'main'] as const) {
      const { thisTurn } = knight.seats[SEAT]!;
      const played = changeSeat({ ...knight, phase }, SEAT, {
        thisTurn: { ...thisTurn, hasPlayedDevelopmentCard: true },
      });
      expect(readDevelopment(played, { kind: 'knight' })).toStrictEqual([
        'already-played',
        'card-not-playable',
      ]);
    }
  });

  it('names a bank that cannot give two resources, for the card that takes two', () => {
    const plenty = holding(main, 'year-of-plenty');
    expect(readDevelopment({ ...plenty, bank: { ore: 1 } }, PLENTY)).toStrictEqual([
      'bank-short',
      'bank-empty',
    ]);
    expect(readDevelopment({ ...plenty, bank: { ore: 2 } }, PLENTY)).toStrictEqual([null, null]);
    expect(readDevelopment({ ...knight, bank: {} }, { kind: 'knight' })).toStrictEqual([
      null,
      null,
    ]);
  });

  it('blames the bank for no other card, nor while it holds two resources', () => {
    const { thisTurn } = knight.seats[SEAT]!;
    const played = { thisTurn: { ...thisTurn, hasPlayedDevelopmentCard: true } };
    const plenty = changeSeat(holding(main, 'year-of-plenty'), SEAT, played);
    expect(readDevelopment({ ...plenty, bank: { ore: 2 } }, PLENTY)[0]).toBe('already-played');
    const drained = changeSeat({ ...knight, bank: {} }, SEAT, played);
    expect(readDevelopment(drained, { kind: 'knight' })[0]).toBe('already-played');
  });

  it('gives the turn to nobody when the view names none', () => {
    const view = { ...viewOf(knight), turn: null, legalActions: [] };
    expect(explainDevelopmentRefusal(view, 'knight')).toBe('not-your-turn');
  });

  it('blames neither the turn nor the moment in a rush while the clock runs', () => {
    const rush = holding(makeRushGame(), 'knight');
    expect(readDevelopment(rush, { kind: 'knight' })).toStrictEqual([null, null]);
    const { thisTurn } = knight.seats[SEAT]!;
    const bought = changeSeat(rush, SEAT, {
      thisTurn: { ...thisTurn, developmentCardsBought: { knight: 1 } },
    });
    expect(readDevelopment(bought, { kind: 'knight' })).toStrictEqual([
      'bought-this-turn',
      'card-not-playable',
    ]);
  });
});

describe('explainProgressRefusal', () => {
  const main = makeCitiesMain(SEAT);
  const roll = makeCitiesRollPhase(SEAT);
  const city = withBuilding(main, SEAT, VERTEX, 'city');

  it('gives no reason for a card the player may play', () => {
    expect(readProgress(main, { kind: 'double-ore' })).toStrictEqual([null, null]);
    expect(readProgress(roll, { kind: 'choose-dice', dice: [1, 2] })).toStrictEqual([null, null]);
  });

  it('names the turn of another player and the wrong moment as the rules do', () => {
    expect(readProgress(makeCitiesMain(1), { kind: 'double-ore' })).toStrictEqual([
      'not-your-turn',
      'not-your-turn',
    ]);
    expect(
      readProgress({ ...main, phase: 'awaiting-decisions' }, { kind: 'double-ore' }),
    ).toStrictEqual(['wrong-phase', 'wrong-phase']);
  });

  it('says which side of the roll the card belongs to', () => {
    expect(readProgress(main, { kind: 'choose-dice', dice: [1, 2] })).toStrictEqual([
      'before-roll-only',
      'wrong-phase',
    ]);
    expect(readProgress(roll, { kind: 'double-ore' })).toStrictEqual([
      'after-roll-only',
      'wrong-phase',
    ]);
  });

  it('plays the dice card in a rush, where no seat rolls, and names dice already chosen', () => {
    const rush = makeRushGame({ expansions: ['cities'] });
    expect(readProgress(rush, { kind: 'choose-dice', dice: [1, 2] })).toStrictEqual([null, null]);
    expect(
      readProgress(withCities(roll, { chosenDice: [3, 4] }), {
        kind: 'choose-dice',
        dice: [1, 2],
      }),
    ).toStrictEqual(['dice-chosen', 'invalid-choice']);
  });

  it('says a card would change nothing when no defender is left to arm', () => {
    expect(readProgress(main, { kind: 'activate-all-defenders' })).toStrictEqual([
      'changes-nothing',
      'invalid-choice',
    ]);
  });

  it('names the bank that holds fewer than two of the resource the card gives', () => {
    for (const [kind, resource] of [
      ['double-wheat', 'wheat'],
      ['double-ore', 'ore'],
    ] as const) {
      const bank = { wheat: 19, ore: 19, [resource]: 1 };
      expect(readProgress({ ...main, bank }, { kind })).toStrictEqual(['bank-short', 'bank-empty']);
    }
  });

  it('names the city an improvement or a wall needs', () => {
    const village = withBuilding(main, SEAT, VERTEX);
    const rivalCity = withBuilding(village, 1, 30, 'city');
    expect(readProgress(rivalCity, { kind: 'cheaper-improvement', track: 'trade' })).toStrictEqual([
      'city-required',
      'city-required',
    ]);
    expect(
      explainProgressRefusal(
        viewOf(holdingProgress(rivalCity, 'free-city-wall')),
        'free-city-wall',
      ),
    ).toBe('city-required');
    const walled = withCities(city, { cityWalls: [VERTEX] });
    expect(readProgress(walled, { kind: 'free-city-wall', vertex: VERTEX })[0]).toBe(
      'changes-nothing',
    );
  });

  it('names the cards missing to pay for a cheaper city or a cheaper improvement', () => {
    const village = withHand(withBuilding(main, SEAT, VERTEX), SEAT, { wheat: 1, ore: 1 });
    const upgrade = { kind: 'cheaper-city', vertex: VERTEX } as const;
    expect(readProgress(village, upgrade)).toStrictEqual(['cards-short', 'insufficient-resources']);
    const rich = withHand(main, SEAT, { wheat: 1, ore: 2 });
    expect(readProgress(rich, upgrade)[0]).toBe('changes-nothing');
    const improve = { kind: 'cheaper-improvement', track: 'trade' } as const;
    const started = IMPROVEMENT_TRACKS.reduce(
      (state, track) => withImprovement(state, SEAT, track, 2),
      city,
    );
    expect(readProgress(started, improve)).toStrictEqual(['cards-short', 'insufficient-resources']);
    const shared = withImprovement(withBuilding(started, 1, 30), SEAT, 'trade', 5);
    expect(readProgress(shared, improve)[0]).toBe('cards-short');
    const topped = IMPROVEMENT_TRACKS.reduce(
      (state, track) => withImprovement(state, SEAT, track, 5),
      city,
    );
    expect(readProgress(topped, improve)).toStrictEqual(['changes-nothing', 'improvement-maxed']);
  });

  it('works out a reason from a view that shows neither a hand nor the cities', () => {
    const unseen = { ...viewOf(city), ownHand: null, cities: null };
    expect(explainProgressRefusal({ ...unseen, legalActions: [] }, 'cheaper-city')).toBe(
      'cards-short',
    );
    expect(explainProgressRefusal({ ...unseen, legalActions: [] }, 'cheaper-improvement')).toBe(
      'cards-short',
    );
  });

  it('reads the improvements of the player, not of another seat', () => {
    const state = IMPROVEMENT_TRACKS.reduce(
      (current, track) => withImprovement(current, 0, track, 5),
      withBuilding(makeCitiesMain(1), 1, VERTEX, 'city'),
    );
    const view = { ...buildSeatView(state, { kind: 'seat', seat: 1 }), legalActions: [] };
    expect(explainProgressRefusal(view, 'cheaper-improvement')).toBe('cards-short');
  });

  it('says of any other card that it would change nothing', () => {
    expect(readProgress(main, { kind: 'forced-exchange' })).toStrictEqual([
      'changes-nothing',
      'invalid-choice',
    ]);
    expect(readProgress(main, { kind: 'spy', victim: 1 })).toStrictEqual([
      'changes-nothing',
      'invalid-choice',
    ]);
  });
});
