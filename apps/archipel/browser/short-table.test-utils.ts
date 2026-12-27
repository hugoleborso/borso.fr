import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { act } from '@domain/rules/game-fixture.test-utils';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { dealTo, HAND, openBuild } from './browser-table.test-utils';

const SEATS = [0, 1, 2, 3, 4, 5] as const satisfies readonly SeatIndex[];

const EVERY_KIND = {
  wood: 2,
  brick: 2,
  wheat: 2,
  wool: 2,
  ore: 2,
  paper: 2,
  cloth: 2,
  coin: 2,
} as const;

type Expansion = 'base' | 'cities';

function startSeats(expansion: Expansion, seatCount: 5 | 6): GameState {
  const settings = { ...makeFixtureSettings(expansion), seatCount } as const;
  const turn = { seat: 0, number: 40, hasRolled: true, buildWindow: null } as const;
  return dealTo(
    { ...driveFixtureGame(settings, 'midgame'), phase: 'main', pending: [], turn },
    HAND,
  );
}

export function startSeaAndCitiesOfSix(): GameState {
  const settings = {
    ...makeFixtureSettings('base'),
    expansions: ['sea', 'cities'] as const,
    seatCount: 6,
  } as const;
  const turn = { seat: 0, number: 40, hasRolled: true, buildWindow: null } as const;
  return dealTo(
    { ...driveFixtureGame(settings, 'midgame'), phase: 'main', pending: [], turn },
    HAND,
  );
}

export function startCounteredOffer(expansion: Expansion, seatCount: 5 | 6): GameState {
  const offered = act(startSeats(expansion, seatCount), 0, {
    type: 'offer-trade',
    give: { wood: 2, brick: 1 },
    receive: { ore: 2 },
    recipients: SEATS.slice(1, seatCount),
  });
  const [trade] = offered.trades;
  if (trade === undefined) throw new Error('no offer is open');
  const counter = {
    kind: 'counter',
    give: { ore: 1, wheat: 1 },
    receive: { wood: 2, brick: 1, wool: 1 },
  } as const;
  return act(offered, 3, { type: 'answer-trade', offer: trade.id, answer: counter });
}

export function startLongestCounters(): GameState {
  const seated = startSeats('cities', 6);
  const seats = seated.seats.map((seat) => ({ ...seat, hand: { ...seat.hand, ...EVERY_KIND } }));
  const recipients = SEATS.slice(1);
  const offered = act({ ...seated, seats }, 0, {
    type: 'offer-trade',
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients,
  });
  const [trade] = offered.trades;
  if (trade === undefined) throw new Error('no offer is open');
  const { wood, brick, wheat, wool, ore, ...receive } = EVERY_KIND;
  const answer = { kind: 'counter', give: { wood, brick, wheat, wool, ore }, receive } as const;
  const countered = recipients.reduce(
    (state, seat) => act(state, seat, { type: 'answer-trade', offer: trade.id, answer }),
    offered,
  );
  return {
    ...countered,
    settings: { ...countered.settings, turnTimerSeconds: 120 },
    deadlines: [{ kind: 'turn-timer', seat: 0, at: '2099-12-21T00:00:00.000Z' }],
  };
}

export function startCrossedRush(expansion: Expansion): GameState {
  const seated = startSeats(expansion, 6);
  const rush: GameState = {
    ...seated,
    settings: { ...seated.settings, mode: 'rush' },
    phase: 'rush-live',
    turn: null,
    rush: {
      interval: 9,
      votedDone: [],
      nextBlockerMover: 0,
      clock: { kind: 'running', nextRollAt: '2099-12-21T00:00:00.000Z' },
    },
  };
  const terms = { type: 'offer-trade', give: { wood: 1 }, receive: { ore: 1 } } as const;
  const offered = act(rush, 0, { ...terms, recipients: SEATS.slice(1) });
  return act(offered, 1, { ...terms, recipients: [0] });
}

export function startAwardsOfSix(turn: SeatIndex): GameState {
  const { cities, ...table } = startSeats('cities', 6);
  if (cities === null) throw new Error('no cities in this game');
  return {
    ...table,
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    awards: { ...table.awards, longestRoad: 2, largestArmy: 2 },
    cities: { ...cities, merchant: { seat: 2, tile: 0 } },
  };
}

export async function measureActionGap(page: Page): Promise<number> {
  return await page.evaluate(() => {
    const tray = document.querySelector('[data-testid=trade-tray]');
    const actions = document.querySelector('[data-testid=action-row]');
    if (tray === null || actions === null) throw new Error('nothing to measure');
    return actions.getBoundingClientRect().top - tray.getBoundingClientRect().bottom;
  });
}

export function startSpyOfSix(): GameState {
  const seated = startSeats('cities', 6);
  const { cities } = seated;
  if (cities === null) throw new Error('no cities in this game');
  const progressCards = {
    'cheap-trades': 1,
    'desert-defender': 1,
    'choose-dice': 1,
    'cheaper-improvement': 1,
    spy: 1,
  };
  return {
    ...seated,
    cities: { ...cities, seats: cities.seats.map((seat) => ({ ...seat, progressCards })) },
  };
}

function startAbsentCities(): GameState {
  const seated = startSeats('cities', 6);
  const controller = {
    kind: 'taken-over',
    reason: 'turn-timer',
    since: '2026-12-26T18:00:00.000Z',
  } as const;
  const seats = seated.seats.map((seat) => (seat.seat === 0 ? { ...seat, controller } : seat));
  return { ...seated, seats };
}

const pressFirst = (name: RegExp) => async (page: Page) => {
  await page.getByRole('button', { name }).first().click();
};

export const TABLE_SHEETS: readonly {
  readonly name: string;
  readonly start: () => GameState;
  readonly open?: (page: Page) => Promise<void>;
}[] = [
  { name: 'the pieces and improvements to build', start: startSeaAndCitiesOfSix, open: openBuild },
  {
    name: 'the own seat, its awards and the bank',
    start: () => startAwardsOfSix(0),
    open: pressFirst(/^À toi/),
  },
  { name: 'the log', start: startSeaAndCitiesOfSix, open: pressFirst(/^Journal/) },
  { name: 'the menu', start: startSeaAndCitiesOfSix, open: pressFirst(/^Menu/) },
  { name: 'the reactions', start: startSeaAndCitiesOfSix, open: pressFirst(/réagir|réaction/i) },
  { name: 'the longest absence', start: startAbsentCities },
];
