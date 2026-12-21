import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { DiceRoll } from '@domain/game-state.types';
import type { CitiesPublicState, OwnHand, SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import {
  aimProgressCard,
  decideProgressChoice,
  projectBarbarianTrack,
  projectImprovementTracks,
  projectProgressCards,
  type ProgressCardState,
  readLevyCard,
  readProgressAim,
  selectLastEventDie,
  selectSkipDecision,
} from './cities-screen.core';
import { makeFixtureView } from './game-cache.test-utils';

const NO_IMPROVEMENT = { science: 0, trade: 0, politics: 0 };

function makeCitySeat(seat: number, activeStrength: number) {
  return {
    seat,
    improvements: NO_IMPROVEMENT,
    progressCardCount: 0,
    progressVictoryPoints: 0,
    defenderOfTheRealmPoints: 0,
    cheapTradeCard: null,
    activeStrength,
  };
}

const CITIES: CitiesPublicState = {
  barbarianPosition: 3,
  barbarianAttacks: 0,
  seats: [
    { ...makeCitySeat(0, 2), improvements: { science: 1, trade: 4, politics: 0 } },
    makeCitySeat(1, 1),
    makeCitySeat(2, 0),
    makeCitySeat(3, 0),
  ],
  defenders: [],
  cityWalls: [],
  metropolises: [
    { track: 'trade', vertex: 4, seat: 0 },
    { track: 'science', vertex: 9, seat: 1 },
  ],
  merchant: null,
  barbarianStrength: 5,
};

const OWN_HAND: OwnHand = {
  hand: {},
  developmentCards: {},
  developmentCardsBoughtThisTurn: {},
  progressCards: null,
};

function withCities(change: Partial<SeatView> = {}): SeatView {
  return makeFixtureView({ cities: CITIES, ...change });
}

const LEVY_WOOD: ProgressCardPlay = { kind: 'resource-levy', resource: 'wood' };
const LEVY_ORE: ProgressCardPlay = { kind: 'resource-levy', resource: 'ore' };
const SWEEP: ProgressCardPlay = { kind: 'blocker-sweep', tile: 3 };
const DOUBLE_WHEAT: ProgressCardPlay = { kind: 'double-wheat' };
const play = (card: ProgressCardPlay): Action => ({ type: 'play-progress-card', card });

function makeCard(change: Partial<ProgressCardState>): ProgressCardState {
  return {
    kind: 'resource-levy',
    track: 'trade',
    count: 1,
    plays: [LEVY_WOOD, LEVY_ORE],
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('projectImprovementTracks', () => {
  it('shows each track with its level, commodity, legal improvement and own metropolis', () => {
    const improve: Action = { type: 'improve-city', track: 'science' };
    const tracks = projectImprovementTracks(withCities({ legalActions: [improve] }));
    expect(tracks).toStrictEqual([
      {
        track: 'science',
        level: 1,
        top: 5,
        commodity: 'paper',
        improve,
        hasMetropolis: false,
      },
      { track: 'trade', level: 4, top: 5, commodity: 'cloth', improve: null, hasMetropolis: true },
      {
        track: 'politics',
        level: 0,
        top: 5,
        commodity: 'coin',
        improve: null,
        hasMetropolis: false,
      },
    ]);
  });

  it('shows no track to a spectator or outside the city expansion', () => {
    expect(projectImprovementTracks(makeFixtureView())).toStrictEqual([]);
    const spectator = makeFixtureView({ cities: CITIES }, { kind: 'spectator' });
    expect(projectImprovementTracks(spectator)).toStrictEqual([]);
  });
});

describe('projectBarbarianTrack', () => {
  it('sets the barbarian strength against the sum of the armed defenders', () => {
    expect(projectBarbarianTrack(withCities())).toStrictEqual({
      position: 3,
      length: 7,
      strength: 5,
      defense: 3,
    });
  });

  it('shows no track outside the city expansion', () => {
    expect(projectBarbarianTrack(makeFixtureView())).toBeNull();
  });
});

describe('selectLastEventDie', () => {
  it('reads the event die of the last roll', () => {
    const history: readonly DiceRoll[] = [
      { revision: 1, dice: [1, 2], eventDie: 'trade', roller: 0 },
      { revision: 2, dice: [5, 6], eventDie: 'politics', roller: 1 },
      { revision: 3, dice: [3, 4], eventDie: 'barbarians', roller: 2 },
    ];
    expect(selectLastEventDie(withCities({ diceHistory: history }))).toBe('barbarians');
  });

  it('reads nothing before the first roll or without an event die', () => {
    expect(selectLastEventDie(withCities({ diceHistory: [] }))).toBeNull();
    expect(
      selectLastEventDie(
        withCities({ diceHistory: [{ revision: 1, dice: [1, 2], eventDie: null, roller: 0 }] }),
      ),
    ).toBeNull();
  });
});

describe('projectProgressCards', () => {
  it('lists the held cards in track order with their legal plays', () => {
    const view = withCities({
      ownHand: { ...OWN_HAND, progressCards: { 'blocker-sweep': 1, 'double-wheat': 2 } },
      legalActions: [play(SWEEP), { type: 'end-turn' }],
    });
    expect(projectProgressCards(view)).toStrictEqual([
      { kind: 'double-wheat', track: 'science', count: 2, plays: [] },
      { kind: 'blocker-sweep', track: 'politics', count: 1, plays: [SWEEP] },
    ]);
  });

  it('lists nothing without a hand of progress cards', () => {
    expect(projectProgressCards(withCities({ ownHand: OWN_HAND }))).toStrictEqual([]);
    expect(projectProgressCards(withCities({ ownHand: null }))).toStrictEqual([]);
  });
});

describe('readProgressAim', () => {
  it('aims a levy at a card, a wall or a sweep at the board, the rest directly', () => {
    expect(readProgressAim([LEVY_WOOD])).toBe('card');
    expect(readProgressAim([{ kind: 'commodity-levy', commodity: 'coin' }])).toBe('card');
    expect(readProgressAim([{ kind: 'free-city-wall', vertex: 4 }])).toBe('board');
    expect(readProgressAim([SWEEP])).toBe('board');
    expect(readProgressAim([DOUBLE_WHEAT])).toBe('direct');
    expect(readProgressAim([])).toBe('direct');
  });
});

describe('decideProgressChoice', () => {
  it('aims a board card, plays a direct card, and plays a levy once a card is picked', () => {
    expect(
      decideProgressChoice(makeCard({ kind: 'blocker-sweep', plays: [SWEEP] }), null),
    ).toStrictEqual({ aimed: 'blocker-sweep', play: null });
    expect(
      decideProgressChoice(makeCard({ kind: 'double-wheat', plays: [DOUBLE_WHEAT] }), null),
    ).toStrictEqual({ aimed: null, play: DOUBLE_WHEAT });
    expect(decideProgressChoice(makeCard({}), LEVY_ORE)).toStrictEqual({
      aimed: null,
      play: LEVY_ORE,
    });
    expect(decideProgressChoice(makeCard({}), null)).toStrictEqual({ aimed: null, play: null });
  });

  it('chooses nothing without a card or a legal play', () => {
    expect(decideProgressChoice(null, null)).toStrictEqual({ aimed: null, play: null });
    expect(decideProgressChoice(makeCard({ plays: [] }), LEVY_ORE)).toStrictEqual({
      aimed: null,
      play: null,
    });
  });
});

describe('readLevyCard', () => {
  it('reads the card a levy takes, and nothing for another card', () => {
    expect(readLevyCard(LEVY_WOOD)).toBe('wood');
    expect(readLevyCard({ kind: 'commodity-levy', commodity: 'cloth' })).toBe('cloth');
    expect(readLevyCard(DOUBLE_WHEAT)).toBeNull();
  });
});

describe('aimProgressCard', () => {
  it('keeps only the plays of the aimed card and hides the harvest hints', () => {
    const view = withCities({
      legalActions: [play(SWEEP), play(DOUBLE_WHEAT), { type: 'end-turn' }],
      harvestHints: [{ vertex: 1, score: 9, isBest: true }],
    });
    const aimed = aimProgressCard(view, 'blocker-sweep');
    expect([aimed.legalActions, aimed.harvestHints]).toStrictEqual([[play(SWEEP)], []]);
  });

  it('leaves the view alone when no card is aimed', () => {
    const view = withCities();
    expect(aimProgressCard(view, null)).toBe(view);
  });
});

describe('selectSkipDecision', () => {
  it('offers to leave a displaced defender off the board when that is legal', () => {
    const skip: Action = { type: 'relocate-defender', to: null };
    const relocate: Action = { type: 'relocate-defender', to: 7 };
    expect(selectSkipDecision(withCities({ legalActions: [relocate, skip] }))).toStrictEqual(skip);
    expect(selectSkipDecision(withCities({ legalActions: [relocate] }))).toBeNull();
    expect(selectSkipDecision(withCities({ legalActions: [{ type: 'end-turn' }] }))).toBeNull();
  });
});
