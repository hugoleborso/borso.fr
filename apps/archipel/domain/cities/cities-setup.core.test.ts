import { describe, expect, it } from 'vitest';
import { DEVELOPMENT_DECKS } from '../rules/development-card.core';
import { readCount } from '../rules/hand.core';
import { makeLobby, makeSettings } from '../rules/game-fixture.test-utils';
import {
  COMMODITY_BANK,
  createCitiesState,
  EVENT_DIE_SIDES,
  PROGRESS_DECKS,
  selectCommodityBank,
  selectDevelopmentDeck,
} from './cities-setup.core';
import { IMPROVEMENT_TRACKS, PROGRESS_CARDS } from './cities.types';

const CITIES = makeSettings({ expansions: ['sea', 'cities'], seatCount: 3 });

// @FollowsBlueprint test-pure-unit
describe('createCitiesState', () => {
  it('leaves the expansion out of a game that does not turn it on', () => {
    expect(createCitiesState(makeSettings({ expansions: ['sea'] }))).toBeNull();
  });

  it('deals every progress card of the three decks, so every effect can come up', () => {
    expect(
      IMPROVEMENT_TRACKS.map((track) =>
        PROGRESS_CARDS[track].filter((card) => readCount(PROGRESS_DECKS[track], card) === 0),
      ),
    ).toEqual([[], [], []]);
  });

  it('opens with the barbarians at the start, full decks and every seat at level zero', () => {
    expect(createCitiesState(CITIES)).toEqual({
      barbarianPosition: 0,
      barbarianAttacks: 0,
      seats: [0, 1, 2].map((seat) => ({
        seat,
        improvements: { science: 0, trade: 0, politics: 0 },
        progressCards: {},
        progressVictoryPoints: 0,
        defenderOfTheRealmPoints: 0,
        cheapTradeCard: null,
      })),
      defenders: [],
      cityWalls: [],
      metropolises: [],
      merchant: null,
      chosenDice: null,
      progressDecks: PROGRESS_DECKS,
    });
  });
});

describe('selectCommodityBank', () => {
  it('stocks the commodities only when the expansion is on', () => {
    expect(selectCommodityBank(CITIES)).toEqual({ paper: 12, cloth: 12, coin: 12 });
    expect(selectCommodityBank(makeSettings())).toEqual({});
  });
});

describe('selectDevelopmentDeck', () => {
  it('empties the development deck when progress cards replace it', () => {
    expect(selectDevelopmentDeck(CITIES, DEVELOPMENT_DECKS.base)).toEqual({});
    expect(selectDevelopmentDeck(makeSettings(), DEVELOPMENT_DECKS.base)).toBe(
      DEVELOPMENT_DECKS.base,
    );
  });
});

describe('EVENT_DIE_SIDES', () => {
  it('shows the barbarians on three sides and each track on one', () => {
    expect(EVENT_DIE_SIDES.toSorted()).toEqual([
      'barbarians',
      'barbarians',
      'barbarians',
      'politics',
      'science',
      'trade',
    ]);
  });
});

describe('createInitialState with the city expansion', () => {
  it('stocks the commodities, empties the development deck and opens the expansion state', () => {
    const lobby = makeLobby({ expansions: ['cities'] });
    expect(lobby.bank).toEqual({
      wood: 19,
      brick: 19,
      wheat: 19,
      wool: 19,
      ore: 19,
      ...COMMODITY_BANK,
    });
    expect(lobby.decks.developmentCards).toEqual({});
    expect(lobby.cities?.seats).toHaveLength(4);
  });
});
