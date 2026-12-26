import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { act } from '@domain/rules/game-fixture.test-utils';
import {
  driveFixtureGame,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import type { Page } from 'playwright';
import { dealTo, HAND } from './browser-table.test-utils';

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

export async function measureOpponents(page: Page) {
  return await page.evaluate(() =>
    [...document.querySelectorAll('button[data-seat]')].map((panel) => {
      const frame = panel.getBoundingClientRect();
      const [header, body] = panel.children;
      const coin = body?.firstElementChild;
      const count = body?.lastElementChild;
      const marks = [...panel.querySelectorAll('[data-turn-mark], [data-award]')];
      if (!header || !coin || !count) throw new Error('nothing to measure');
      const digits = document.createRange();
      digits.selectNodeContents(coin);
      const [text, cards] = [digits, count].map((part) => part.getBoundingClientRect());
      if (!text || !cards) throw new Error('nothing to measure');
      const middle = text.top + text.height / 2;
      const inks = [
        { left: text.left, right: text.right, top: middle - 4, bottom: middle + 4 },
        { left: cards.left, right: cards.right, top: cards.top + 2, bottom: cards.bottom - 2 },
      ];
      const boxes = marks.map((mark) => mark.getBoundingClientRect());
      return {
        top: frame.top,
        height: frame.height,
        name: panel.ariaLabel,
        marks: marks.length,
        spilled: [coin, count, ...marks]
          .map((part) => part.getBoundingClientRect())
          .filter(
            (part) =>
              part.left < frame.left ||
              part.right > frame.right ||
              part.top < frame.top ||
              part.bottom > frame.bottom,
          ).length,
        covering: boxes.filter((box) =>
          inks.some(
            (ink) =>
              box.left < ink.right &&
              ink.left < box.right &&
              box.top < ink.bottom &&
              ink.top < box.bottom,
          ),
        ).length,
      };
    }),
  );
}

export async function measureCornerGap(page: Page): Promise<number> {
  return await page.evaluate(() => {
    const tray = document.querySelector('[data-testid=trade-tray]');
    const corner = document.querySelector('[data-corner]');
    if (tray === null || corner === null) throw new Error('nothing to measure');
    return corner.getBoundingClientRect().top - tray.getBoundingClientRect().bottom;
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
