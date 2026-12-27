import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { act } from '@domain/rules/game-fixture.test-utils';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { dealTo, HAND, openBuild, takeOver } from './browser-table.test-utils';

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

function startSeaAndCities(seatCount: 4 | 6): GameState {
  const settings = {
    ...makeFixtureSettings('base'),
    expansions: ['sea', 'cities'] as const,
    seatCount,
  } as const;
  const turn = { seat: 0, number: 40, hasRolled: true, buildWindow: null } as const;
  return dealTo(
    { ...driveFixtureGame(settings, 'midgame'), phase: 'main', pending: [], turn },
    HAND,
  );
}

export const startSeaAndCitiesOfFour = () => startSeaAndCities(4);
export const startSeaAndCitiesOfSix = () => startSeaAndCities(6);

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
    seats: takeOver({ ...table, cities }, (seat) => seat !== 0),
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

export function startDimmed(): GameState {
  const pending = [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }] as const;
  return { ...startSeats('base', 6), phase: 'awaiting-decisions', pending };
}

export async function measureVeilSeam(page: Page): Promise<number> {
  const picture = (await page.screenshot()).toString('base64');
  return await page.evaluate(async (source) => {
    const image = Object.assign(new Image(), { src: `data:image/png;base64,${source}` });
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), {
      width: image.width,
      height: image.height,
    });
    const paper = canvas.getContext('2d');
    const veil = document.querySelector('[data-sea-veil]')?.getBoundingClientRect();
    if (paper === null || veil === undefined) throw new Error('nothing to measure');
    paper.drawImage(image, 0, 0);
    const row = Math.round(innerHeight * 0.75);
    const steps = [veil.left, veil.right].flatMap((edge) => {
      const { data } = paper.getImageData(Math.floor(edge) - 3, row, 7, 1);
      const light = [0, 1, 2, 3, 4, 5, 6].map(
        (pixel) => (data[pixel * 4 + 1] ?? 0) + (data[pixel * 4 + 2] ?? 0),
      );
      return light.slice(1).map((value, before) => Math.abs(value - (light[before] ?? 0)));
    });
    return Math.max(...steps);
  }, picture);
}

export async function measureAnswers(page: Page) {
  return await page.evaluate(() =>
    [...document.querySelectorAll('[data-answer]')].map((answer) => {
      const tile = answer.getBoundingClientRect();
      const radius = Number.parseFloat(getComputedStyle(answer).borderTopLeftRadius);
      const name = answer.querySelector('[data-answer-name]');
      if (name === null) throw new Error('an answer without a name');
      const text = document.createRange();
      text.selectNodeContents(name);
      const lines = [...text.getClientRects()];
      const isShaved = lines.some(({ left, right, top }) => {
        const above = tile.top + radius - top;
        const beside = Math.max(tile.left + radius - left, right - tile.right + radius);
        return above > 0 && beside > 0 && Math.hypot(above, beside) > radius;
      });
      const icons = [...answer.querySelectorAll('svg')]
        .map((icon) => icon.getBoundingClientRect())
        .filter(({ height }) => height > 0);
      const nameEnd = Math.max(...lines.map(({ bottom }) => bottom));
      const nameStart = Math.min(...lines.map(({ top }) => top));
      const band = answer.querySelector('[data-answer-band]')?.getBoundingClientRect();
      if (band === undefined) throw new Error('an answer without a colour band');
      const [mark] = icons;
      return {
        isShaved,
        isCut: nameStart < band.top || nameEnd > band.bottom,
        row: Math.round(tile.top),
        bandEnd: band.bottom,
        markMiddle: icons.length === 1 && mark !== undefined ? mark.top + mark.height / 2 : null,
        lines: new Set(lines.map(({ top }) => top)).size,
        roomOverIcon: Math.min(...icons.map(({ top }) => top)) - nameEnd,
      };
    }),
  );
}

export function findWidestStep(answers: Awaited<ReturnType<typeof measureAnswers>>): number {
  const spread = (heights: readonly number[]) => Math.max(...heights) - Math.min(...heights);
  const steps = answers.flatMap(({ row }) => {
    const beside = answers.filter((answer) => answer.row === row);
    const marks = beside.flatMap(({ markMiddle }) => (markMiddle === null ? [] : [markMiddle]));
    return [spread(beside.map(({ bandEnd }) => bandEnd)), marks.length > 0 ? spread(marks) : 0];
  });
  return Math.max(...steps);
}

export async function listRaisedPanels(page: Page): Promise<readonly string[]> {
  return await page.evaluate(() =>
    [...document.querySelectorAll('[role=dialog] :not(button, button *)')]
      .filter((panel) =>
        /(?<!rgba\(0, 0, 0, 0\) )0px 3px 0px/.test(getComputedStyle(panel).boxShadow),
      )
      .map((panel) => panel.className),
  );
}

export async function listCoveredBySideOf(page: Page): Promise<readonly string[]> {
  return await page.evaluate(() => {
    const panel = document.querySelector('[role=dialog]')?.getBoundingClientRect();
    if (panel === undefined) throw new Error('no panel is open');
    return [...document.querySelectorAll('button[data-seat], [data-testid=bank]')]
      .filter((part) => {
        const { top, bottom, left, right } = part.getBoundingClientRect();
        const isInColumn = left < panel.right && right > panel.left;
        return isInColumn && top < panel.bottom && bottom > panel.top;
      })
      .map((part) => part.getAttribute('data-seat') ?? 'bank');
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
  return { ...seated, seats: takeOver(seated, (seat) => seat === 0) };
}

async function failToResume(page: Page): Promise<void> {
  await page.route('**/api/games/*/resume', async (route) => {
    await route.fulfill({ status: 500, json: {} });
  });
  await page.getByRole('dialog').getByRole('button').click();
  await page.getByRole('dialog').getByRole('alert').waitFor();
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
  {
    name: 'the longest absence, once taking the seat back failed',
    start: startAbsentCities,
    open: failToResume,
  },
];
