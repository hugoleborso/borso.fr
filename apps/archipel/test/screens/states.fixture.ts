import type { ActionRecord, RandomOutcome } from '@domain/action.types';
import type { GameSettings, SeatCount, SeatIndex } from '@domain/game-settings.types';
import type { GameState, PendingDecision } from '@domain/game-state.types';
import { reduceRecord } from '@domain/reduce.core';
import { act, makeRecord, withDevelopmentCards } from '@domain/rules/game-fixture.test-utils';
import { createInitialState } from '@domain/rules/initial-state.core';
import { selectSetupSeat } from '@domain/rules/setup.core';
import {
  driveFixtureGame,
  makeFixtureSettings,
  rankCandidates,
  startFixtureGame,
} from '@site/components/organisms/board-fixtures.core';
import { dealTo, HAND, offer, startMain, startRush } from '../../browser/browser-table.test-utils';
import {
  startCounteredOffer,
  startCrossedRush,
  startLongestCounters,
  startSeaAndCitiesOfSix,
} from '../../browser/short-table.test-utils';

export const WALKED_AT = '2026-12-21T18:00:00.000Z';
const SOON = '2026-12-21T18:01:30.000Z';
const LOG_LENGTH = 40;
const FIRST_DICE: RandomOutcome = {
  firstSeat: 0,
  dice: [3, 4],
  eventDie: 'science',
  progressCards: [],
};

export interface TableState {
  readonly state: GameState;
  readonly seat: SeatIndex;
}

function sized(seatCount: SeatCount, settings: Partial<GameSettings> = {}): GameState {
  const chosen = { ...makeFixtureSettings('base'), seatCount, ...settings };
  const midgame = driveFixtureGame(chosen, 'midgame');
  const turn = { seat: 0, number: 40, hasRolled: true, buildWindow: null } as const;
  return dealTo({ ...midgame, phase: 'main', pending: [], turn }, HAND);
}

function timed(state: GameState): GameState {
  return {
    ...state,
    settings: { ...state.settings, turnTimerSeconds: 120 },
    deadlines: [{ kind: 'turn-timer', seat: 0, at: SOON }],
  };
}

function owing(state: GameState, decision: PendingDecision): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

function rollingSoon(state: GameState): GameState {
  const { rush } = state;
  if (rush === null) throw new Error('no rush in this game');
  return {
    ...state,
    rush: { ...rush, clock: { kind: 'running', nextRollAt: SOON } },
    deadlines: [{ kind: 'rush-roll', at: SOON }],
  };
}

function atOwnSeat(state: GameState): TableState {
  return { state, seat: 0 };
}

function setUp(seatCount: SeatCount): TableState {
  const settings = { ...makeFixtureSettings('base'), seatCount };
  const state = driveFixtureGame(settings, 'setup');
  return { state, seat: selectSetupSeat(state) };
}

export function lobby(seatCount: SeatCount): GameState {
  return createInitialState({ ...makeFixtureSettings('base'), seatCount, pointTarget: 10 });
}

export function finished(seatCount: SeatCount): GameState {
  return { ...sized(seatCount), phase: 'finished', winner: 0 };
}

const TERMS = {
  type: 'offer-trade',
  give: { wood: 2, brick: 1 },
  receive: { ore: 2 },
} as const;

function ownOffer(seatCount: SeatCount): GameState {
  const recipients = Array.from({ length: seatCount - 1 }, (_, index) => index + 1);
  return act(sized(seatCount), 0, { ...TERMS, recipients });
}

function received(seatCount: SeatCount): GameState {
  const opening = sized(seatCount);
  const turn = { seat: 1, number: 41, hasRolled: true, buildWindow: null } as const;
  return act({ ...opening, turn }, 1, { ...TERMS, recipients: [0] });
}

function counterSent(): GameState {
  const offered = received(6);
  const [trade] = offered.trades;
  if (trade === undefined) throw new Error('no offer is open');
  return act(offered, 0, {
    type: 'answer-trade',
    offer: trade.id,
    answer: { kind: 'counter', give: { wheat: 2, wool: 1 }, receive: { wood: 2, brick: 2 } },
  });
}

function holdingCards(): GameState {
  return withDevelopmentCards(sized(6), 0, {
    knight: 3,
    'road-building': 2,
    'year-of-plenty': 2,
    monopoly: 2,
    'victory-point': 2,
  });
}

function holdingProgress(): GameState {
  const state = startSeaAndCitiesOfSix();
  const { cities } = state;
  if (cities === null) throw new Error('no cities in this game');
  const progressCards = {
    'cheap-trades': 1,
    'desert-defender': 1,
    'choose-dice': 1,
    'cheaper-improvement': 1,
    spy: 1,
  };
  return {
    ...state,
    cities: { ...cities, seats: cities.seats.map((seat) => ({ ...seat, progressCards })) },
  };
}

function citiesMain(): GameState {
  return dealTo(startSeaAndCitiesOfSix(), { ...HAND, paper: 4, cloth: 4, coin: 4 });
}

function takenOver(): GameState {
  const state = sized(6);
  return {
    ...state,
    seats: state.seats.map((seat) =>
      seat.seat === 0
        ? {
            ...seat,
            controller: { kind: 'taken-over', reason: 'absent', since: '2026-12-21T17:40:00.000Z' },
          }
        : seat,
    ),
  };
}

export const STATES = {
  setUpOfTwo: () => setUp(2),
  setUpOfSix: () => setUp(6),
  turnOfTwo: () => atOwnSeat(timed(sized(2))),
  turnOfSix: () => atOwnSeat(timed(sized(6))),
  toRoll: () =>
    atOwnSeat({
      ...sized(6),
      phase: 'roll',
      turn: { seat: 0, number: 40, hasRolled: false, buildWindow: null },
    }),
  waiting: () => ({ state: sized(6), seat: 3 }),
  buildWindow: () => ({
    state: {
      ...sized(6),
      phase: 'build-window' as const,
      turn: { seat: 0, number: 40, hasRolled: true, buildWindow: { seat: 1, remaining: [2, 3] } },
    },
    seat: 1,
  }),
  seaAndCities: () => atOwnSeat(timed(citiesMain())),
  seaOfTwo: () => atOwnSeat(sized(2, { expansions: ['sea'] })),
  development: () => atOwnSeat(holdingCards()),
  progress: () => atOwnSeat(holdingProgress()),
  ownOfferOfTwo: () => atOwnSeat(ownOffer(2)),
  ownOfferOfSix: () => atOwnSeat(ownOffer(6)),
  countersOfSix: () => atOwnSeat({ ...startLongestCounters(), deadlines: [] }),
  counteredOfFive: () => atOwnSeat(startCounteredOffer('cities', 5)),
  receivedOfTwo: () => atOwnSeat(received(2)),
  receivedOfSix: () => atOwnSeat(timed(received(6))),
  receivedByMain: () => atOwnSeat(act(startMain('base', 1), 1, offer(1))),
  counterSentOfSix: () => atOwnSeat(counterSent()),
  rush: () => atOwnSeat(rollingSoon(startRush())),
  rushOffer: () => atOwnSeat(rollingSoon(act(startRush(), 1, offer(1)))),
  rushOfferOfThreeKinds: () =>
    atOwnSeat(
      rollingSoon(
        act(startRush(), 1, {
          ...TERMS,
          give: { wood: 1, brick: 1, wheat: 1 },
          recipients: [0, 2, 3],
        }),
      ),
    ),
  crossedRush: () => atOwnSeat(rollingSoon(startCrossedRush('cities'))),
  robber: () =>
    atOwnSeat(owing(sized(6), { kind: 'move-blocker', seat: 0, blockers: ['blocker'] })),
  stealFromFive: () =>
    atOwnSeat(owing(sized(6), { kind: 'steal', seat: 0, victims: [1, 2, 3, 4, 5] })),
  discard: () =>
    atOwnSeat(owing(sized(6), { kind: 'discard', seat: 0, count: 10, cause: 'seven' })),
  gold: () =>
    atOwnSeat(owing(sized(6, { expansions: ['sea'] }), { kind: 'choose-gold', seat: 0, count: 3 })),
  aqueduct: () => atOwnSeat(owing(citiesMain(), { kind: 'choose-aqueduct-resource', seat: 0 })),
  reward: () => atOwnSeat(owing(citiesMain(), { kind: 'choose-progress-reward', seat: 0 })),
  giveCards: () => atOwnSeat(owing(citiesMain(), { kind: 'give-cards', seat: 0, to: 1, count: 4 })),
  discardProgress: () =>
    atOwnSeat(owing(holdingProgress(), { kind: 'discard-progress-card', seat: 0 })),
  takenOver: () => atOwnSeat(takenOver()),
  spectated: () => ({ state: sized(6), seat: -1 }),
} satisfies Readonly<Record<string, () => TableState>>;

export function playedGame(seatCount: SeatCount): {
  readonly settings: GameSettings;
  readonly records: readonly ActionRecord[];
} {
  const opening = createInitialState({ ...makeFixtureSettings('base'), seatCount });
  const started = makeRecord(
    opening,
    { kind: 'clock' },
    { type: 'game-started', roster: opening.seats.map(() => ({ kind: 'human' })) },
    { firstSeat: 0 },
  );
  const records: ActionRecord[] = [started];
  let state = startFixtureGame(opening);
  while (records.length < LOG_LENGTH) {
    const next = stepRecorded(state);
    if (next === null) break;
    records.push(next.record);
    ({ state } = next);
  }
  return { settings: opening.settings, records };
}

function stepRecorded(state: GameState): { state: GameState; record: ActionRecord } | null {
  for (const { seat } of state.seats) {
    for (const action of rankCandidates(state, seat)) {
      const record = makeRecord(state, { kind: 'seat', seat }, action, FIRST_DICE);
      const reduced = reduceRecord(state, record);
      if (reduced.kind === 'applied') return { state: reduced.state, record };
    }
  }
  return null;
}
