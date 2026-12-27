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
  readAimMoment,
  readPickedCard,
  readProgressAim,
  requiresPicker,
  requiresTallTable,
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
    {
      ...makeCitySeat(0, 2),
      improvements: { science: 1, trade: 4, politics: 0 },
    },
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
  chosenDice: null,
  barbarianStrength: 5,
};

const OWN_HAND: OwnHand = {
  hand: {},
  developmentCards: {},
  developmentCardsBoughtThisTurn: {},
  peek: null,
  progressCards: null,
};

function withCities(change: Partial<SeatView> = {}): SeatView {
  return makeFixtureView({ cities: CITIES, ...change });
}

const LEVY_WOOD: ProgressCardPlay = { kind: 'resource-levy', resource: 'wood' };
const LEVY_ORE: ProgressCardPlay = { kind: 'resource-levy', resource: 'ore' };
const SWEEP: ProgressCardPlay = { kind: 'blocker-sweep', tile: 3 };
const DOUBLE_WHEAT: ProgressCardPlay = { kind: 'double-wheat' };
const play = (card: ProgressCardPlay): Action => ({
  type: 'play-progress-card',
  card,
});

function makeCard(change: Partial<ProgressCardState>): ProgressCardState {
  return {
    kind: 'resource-levy',
    track: 'trade',
    count: 1,
    plays: [LEVY_WOOD, LEVY_ORE],
    refusal: null,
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
        cost: 2,
        improve,
        hasMetropolis: false,
      },
      {
        track: 'trade',
        level: 4,
        top: 5,
        commodity: 'cloth',
        cost: 5,
        improve: null,
        hasMetropolis: true,
      },
      {
        track: 'politics',
        level: 0,
        top: 5,
        commodity: 'coin',
        cost: 1,
        improve: null,
        hasMetropolis: false,
      },
    ]);
  });

  it('has no next cost on a track at its top', () => {
    const improvements = { science: 5, trade: 4, politics: 0 };
    const seats = CITIES.seats.map((seat) => (seat.seat === 0 ? { ...seat, improvements } : seat));
    const view = withCities({ cities: { ...CITIES, seats } });
    expect(projectImprovementTracks(view).map(({ cost }) => cost)).toStrictEqual([null, 5, 1]);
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
        withCities({
          diceHistory: [{ revision: 1, dice: [1, 2], eventDie: null, roller: 0 }],
        }),
      ),
    ).toBeNull();
  });
});

describe('projectProgressCards', () => {
  it('lists the held cards in track order with their legal plays', () => {
    const view = withCities({
      ownHand: {
        ...OWN_HAND,
        progressCards: { 'blocker-sweep': 1, 'double-wheat': 2 },
      },
      legalActions: [play(SWEEP), { type: 'end-turn' }],
    });
    expect(projectProgressCards(view)).toStrictEqual([
      { kind: 'double-wheat', track: 'science', count: 2, plays: [], refusal: 'wrong-phase' },
      { kind: 'blocker-sweep', track: 'politics', count: 1, plays: [SWEEP], refusal: null },
    ]);
  });

  it('lists nothing without a hand of progress cards', () => {
    expect(projectProgressCards(withCities({ ownHand: OWN_HAND }))).toStrictEqual([]);
    expect(projectProgressCards(withCities({ ownHand: null }))).toStrictEqual([]);
  });
});

describe('requiresPicker', () => {
  it('keeps a picker for a choice made in the sheet, not on the board nor for a direct play', () => {
    expect(requiresPicker(makeCard({}))).toBe(true);
    expect(requiresPicker(makeCard({ plays: [SWEEP] }))).toBe(false);
    expect(requiresPicker(makeCard({ plays: [DOUBLE_WHEAT] }))).toBe(false);
    expect(requiresPicker(makeCard({ plays: [] }))).toBe(false);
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

  it('aims every card that needs a choice at the picker or the board that makes it', () => {
    const aims = (
      [
        [{ kind: 'cheap-trades', card: 'coin' }, 'card'],
        [{ kind: 'cheaper-city', vertex: 1 }, 'board'],
        [{ kind: 'place-merchant', tile: 5 }, 'board'],
        [{ kind: 'remove-road', edge: 2 }, 'board'],
        [{ kind: 'swap-number-tokens', tiles: [5, 6] }, 'board'],
        [{ kind: 'free-promotions', defenders: [1] }, 'board'],
        [{ kind: 'displace-defender', defender: 3 }, 'board'],
        [{ kind: 'choose-dice', dice: [2, 3] }, 'dice'],
        [{ kind: 'cheaper-improvement', track: 'trade' }, 'track'],
        [{ kind: 'take-from-leader', victim: 1 }, 'seat'],
        [{ kind: 'desert-defender', victim: 1 }, 'seat'],
        [{ kind: 'spy', victim: 1 }, 'seat'],
        [{ kind: 'double-ore' }, 'direct'],
        [{ kind: 'free-roads' }, 'direct'],
        [{ kind: 'forced-exchange' }, 'direct'],
        [{ kind: 'sabotage' }, 'direct'],
        [{ kind: 'activate-all-defenders' }, 'direct'],
        [{ kind: 'collect-gifts' }, 'direct'],
      ] as const
    ).map(([card, aim]) => [readProgressAim([card]), aim]);
    for (const [found, expected] of aims) expect(found).toBe(expected);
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
    expect(decideProgressChoice(makeCard({}), null)).toStrictEqual({
      aimed: null,
      play: null,
    });
  });

  it('plays a dice, track or seat card once its choice is picked', () => {
    const dice = { kind: 'choose-dice', dice: [4, 4] } as const;
    const track = { kind: 'cheaper-improvement', track: 'politics' } as const;
    const victim = { kind: 'spy', victim: 2 } as const;
    expect(
      [dice, track, victim].map(
        (picked) =>
          decideProgressChoice(makeCard({ kind: picked.kind, plays: [picked] }), picked).play,
      ),
    ).toStrictEqual([dice, track, victim]);
  });

  it('chooses nothing without a card or a legal play', () => {
    expect(decideProgressChoice(null, null)).toStrictEqual({
      aimed: null,
      play: null,
    });
    expect(decideProgressChoice(makeCard({ plays: [] }), LEVY_ORE)).toStrictEqual({
      aimed: null,
      play: null,
    });
  });
});

describe('readPickedCard', () => {
  it('reads the card a levy takes, and nothing for another card', () => {
    expect(readPickedCard(LEVY_WOOD)).toBe('wood');
    expect(readPickedCard({ kind: 'commodity-levy', commodity: 'cloth' })).toBe('cloth');
    expect(readPickedCard(DOUBLE_WHEAT)).toBeNull();
    expect(readPickedCard({ kind: 'cheap-trades', card: 'paper' })).toBe('paper');
  });
});

describe('aimProgressCard', () => {
  it('keeps only the plays of the aimed card', () => {
    const view = withCities({
      legalActions: [play(SWEEP), play(DOUBLE_WHEAT), { type: 'end-turn' }],
    });
    const aimed = aimProgressCard(view, 'blocker-sweep');
    expect(aimed.legalActions).toStrictEqual([play(SWEEP)]);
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

describe('readAimMoment', () => {
  const turn = { seat: 0, number: 4, hasRolled: true, buildWindow: null };
  const rush = {
    interval: 2,
    clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
    votedDone: [],
    nextBlockerMover: 0,
  } as const;
  const classic = withCities({ phase: 'main', turn });
  const live = withCities({ phase: 'rush-live', turn: null, rush });

  it('changes with the turn, the phase, the rush interval and a decision the seat owes', () => {
    const pending = [{ kind: 'choose-aqueduct-resource', seat: 0 }] as const;
    const moments = [
      classic,
      withCities({ phase: 'awaiting-decisions', turn }),
      withCities({ phase: 'main', turn: { ...turn, seat: 1 } }),
      withCities({ phase: 'main', turn: { ...turn, number: 5 } }),
      withCities({ phase: 'main', turn, pending }),
      live,
      withCities({ phase: 'rush-live', turn: null, rush: { ...rush, interval: 3 } }),
      withCities({ phase: 'rush-live', turn: null, rush, pending }),
    ].map(readAimMoment);
    expect(new Set(moments).size).toBe(moments.length);
  });

  it('stays the same through the moves of the other seats', () => {
    expect(readAimMoment({ ...live, revision: live.revision + 1 })).toBe(readAimMoment(live));
    const voted = { ...live, rush: { ...rush, votedDone: [2] } };
    expect(readAimMoment(voted)).toBe(readAimMoment(live));
    const other = [{ kind: 'choose-aqueduct-resource', seat: 1 }] as const;
    expect(readAimMoment({ ...live, pending: other })).toBe(readAimMoment(live));
  });
});

describe('requiresTallTable', () => {
  it('holds only for the table with both the sea map and the rows of the cities', () => {
    expect(requiresTallTable([])).toBe(false);
    expect(requiresTallTable(['sea'])).toBe(false);
    expect(requiresTallTable(['cities'])).toBe(false);
    expect(requiresTallTable(['cities', 'sea'])).toBe(true);
  });
});
