import { randomUUID } from 'node:crypto';
import { requireSeat } from '@domain/rules/game-access.core';
import {
  type AbsenceSummary,
  BUILT_PIECES,
  type TableSeat,
} from '@domain/views/live-message.types';
import type { Action, ActionRecord, RandomOutcome } from '@domain/action.types';
import type { HandCardCounts } from '@domain/board/board.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { JOIN_CODE_LENGTH } from '@domain/join-code.core';
import { reduceRecord } from '@domain/reduce.core';
import { act, makeRecord, withHand } from '@domain/rules/game-fixture.test-utils';
import { scheduleRushRoll } from '@domain/rush/rush-clock.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import {
  type BoardFixtureName,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import { composeSeatTokenKey } from '@site/lib/device-profile.core';
import type { Browser, Page, Route } from 'playwright';
import { expect } from 'vitest';
import { listContacts } from './contacts.test-utils';

export const HAND = { wood: 4, brick: 4, wheat: 4, wool: 4, ore: 4 };
const TERMS = { give: { wood: 1 }, receive: { ore: 1 } };
const NEARLY_TEN_MINUTES = 599_000;
export const LATER_THAN_THE_TEST = new Date(Date.now() + NEARLY_TEN_MINUTES).toISOString();
const idlePages = new WeakMap<Browser, Page>();
const OWN_SEAT: SeatIndex = 0;
const TAKEN_OVER = {
  kind: 'taken-over',
  reason: 'turn-timer',
  since: '2026-12-26T18:00:00.000Z',
} as const;
const DRAWN = { developmentCard: 'knight' } as const;
const REFUSED_STATUS = 409;
const MISSING_STATUS = 404;

const TABLE_COLOURS: readonly PlayerColour[] = [
  'red',
  'blue',
  'white',
  'purple',
  'green',
  'orange',
];
const NICKNAMES = ['Camille', 'Hugo', 'Inès', 'Maximilienne Wilhelmine', 'Théo', 'Léa'];

const EVERY_CARD = { wood: 9, brick: 9, wheat: 9, wool: 9, ore: 9, paper: 9, cloth: 9, coin: 9 };
const LONGEST_ABSENCE: AbsenceSummary = {
  reason: 'turn-timer',
  turns: 12,
  dice: null,
  received: EVERY_CARD,
  stolen: EVERY_CARD,
  built: BUILT_PIECES.map((piece) => ({ piece, count: 2 })),
  points: { before: 4, after: 9 },
};

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

function seatTable(state: GameState, changeSeat: ChangeSeat): TableSeat[] {
  return state.seats.map(({ seat }) => ({
    seat,
    kind: 'human',
    nickname: NICKNAMES[seat] ?? '',
    colour: TABLE_COLOURS[seat] ?? 'red',
    bot: null,
    isReady: true,
    ...changeSeat(seat),
  }));
}

export type ChangeSeat = (seat: SeatIndex) => Partial<TableSeat>;

export interface BrowserTable {
  readonly page: Page;
  readonly sent: Action[];
  readonly read: () => GameState;
  readonly show: (state: GameState) => Promise<void>;
  readonly play: (seat: SeatIndex, action: Action, outcome?: RandomOutcome) => Promise<void>;
  readonly close: () => Promise<void>;
}

function isApiCall(url: URL): boolean {
  return url.pathname.startsWith('/api/');
}

// @FollowsBlueprint test-fixtures-object-mother
export async function openTable(
  browser: Browser,
  address: string,
  opening: GameState,
  viewport: ViewportSize,
  reducedMotion: 'reduce' | 'no-preference' = 'reduce',
  changeSeat: ChangeSeat = () => ({}),
): Promise<BrowserTable> {
  let state = opening;
  let log: readonly ActionRecord[] = [];
  const sent: Action[] = [];
  const code = randomUUID().slice(0, JOIN_CODE_LENGTH).replaceAll(/[01]/gu, 'Z').toUpperCase();
  const idle = idlePages.get(browser);
  idlePages.delete(browser);
  const page = idle ?? (await browser.newPage({ serviceWorkers: 'block', locale: 'fr-FR' }));
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion });
  const answer = () => ({
    code,
    status: 'live',
    hostSeat: OWN_SEAT,
    rematchCode: null,
    groupId: null,
    table: seatTable(state, changeSeat),
    view: buildSeatView(
      state,
      { kind: 'seat', seat: OWN_SEAT },
      state.seats.map(({ seat }) => seat),
    ),
    log,
    absence: requireSeat(state, OWN_SEAT).controller.kind === 'taken-over' ? LONGEST_ABSENCE : null,
  });
  const playSent = async (route: Route) => {
    const { action }: { action: Action } = route.request().postDataJSON();
    sent.push(action);
    const actor = { kind: 'seat', seat: OWN_SEAT } as const;
    const record = makeRecord(state, actor, action, DRAWN);
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused') {
      const json = { ...answer(), refused: reduced.refusal };
      await route.fulfill({ status: REFUSED_STATUS, json });
      return;
    }
    ({ state } = reduced);
    log = [record];
    await route.fulfill({ json: answer() });
  };
  await page.route(isApiCall, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/config') await route.fulfill({ json: { websocketUrl: null } });
    else if (path === `/api/games/${code}/actions`) await playSent(route);
    else if (path.startsWith(`/api/games/${code}`)) await route.fulfill({ json: answer() });
    else await route.fulfill({ status: MISSING_STATUS, json: {} });
  });
  if (idle === undefined) await page.goto(address);
  await page.evaluate(
    ([key, path]) => {
      localStorage.setItem(key, 'token');
      document.querySelector('[data-revision]')?.setAttribute('data-left', '');
      history.pushState({ depth: 0 }, '', path);
      dispatchEvent(new PopStateEvent('popstate'));
    },
    [composeSeatTokenKey(code), `/${code}`] as const,
  );
  await page.locator('[data-left]').waitFor({ state: 'detached' });
  await page.locator('[data-board] [role=button], [data-board] image').first().waitFor();
  const holdApart = async () => {
    if (reducedMotion === 'reduce') await waitUntilApart(page);
  };
  await holdApart();
  const show = async (next: GameState) => {
    state = next;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.locator(`[data-revision="${next.revision}"]`).waitFor();
    const isMotionReduced = await page.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    if (!isMotionReduced) return;
    await page.locator('[data-roll-hold]').waitFor({ state: 'detached' });
    await holdApart();
  };
  return {
    page,
    sent,
    read: () => state,
    show,
    play: async (seat, action, outcome) => {
      log = [makeRecord(state, { kind: 'seat', seat }, action, outcome)];
      await show(act(state, seat, action, outcome));
    },
    close: async () => {
      await holdApart();
      await page.unrouteAll();
      await page.mouse.move(0, 0);
      idlePages.set(browser, page);
    },
  };
}

export async function waitUntilStill(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const listMoving = () =>
      document
        .getAnimations()
        .filter(
          ({ playState, effect }) =>
            playState !== 'finished' && Number.isFinite(effect?.getComputedTiming().endTime),
        );
    const pictures = new Set(
      [...document.querySelectorAll('image')].map(({ href }) => href.baseVal),
    );
    const drawn = [...pictures].map((src) => Object.assign(new Image(), { src }).decode());
    await Promise.all([document.fonts.ready, ...drawn]);
    for (let moving = listMoving(); moving.length > 0; moving = listMoving()) {
      await Promise.allSettled(moving.map(({ finished }) => finished));
    }
  });
}

export async function waitUntilApart(page: Page): Promise<void> {
  await waitUntilStill(page);
  expect(await listContacts(page)).toEqual([]);
}

export async function openBuild(page: Page): Promise<void> {
  await page.locator('[data-testid=build-button]').click();
  await page.getByRole('dialog').waitFor();
}

export function dealTo(state: GameState, hand: HandCardCounts): GameState {
  const dealt = state.seats.reduce((current, { seat }) => withHand(current, seat, hand), state);
  return { ...dealt, revision: state.revision + 1 };
}

export function startMain(name: BoardFixtureName, seat: SeatIndex): GameState {
  const midgame = driveFixtureGame(makeFixtureSettings(name), 'midgame');
  const turn = { seat, number: 40, hasRolled: true, buildWindow: null };
  return dealTo({ ...midgame, phase: 'main', pending: [], turn }, HAND);
}

export function takeOver(
  state: GameState,
  isTaken: (seat: SeatIndex) => boolean,
): GameState['seats'] {
  return state.seats.map((seat) =>
    isTaken(seat.seat) ? { ...seat, controller: TAKEN_OVER } : seat,
  );
}

export function turnToRush(state: GameState): GameState {
  const settings = { ...state.settings, mode: 'rush' } as const;
  const rush = { interval: 9, votedDone: [], nextBlockerMover: 0 } as const;
  return scheduleRushRoll({ ...state, settings }, rush, LATER_THAN_THE_TEST);
}

export function startRush(name: BoardFixtureName = 'base'): GameState {
  return turnToRush(startMain(name, 0));
}

export function offer(from: SeatIndex): Action {
  const recipients = ([0, 1, 2, 3] as const).filter((seat) => seat !== from);
  return { type: 'offer-trade', ...TERMS, recipients };
}

export async function measureSeats(page: Page) {
  return await page.evaluate(() => {
    const pen = document.createElement('canvas').getContext('2d');
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const round = (pixels: number) => Math.round(pixels * 10) / 10;
    const enlargement = 16;
    const measureInk = (counts: Element) => {
      const digits = [...counts.childNodes].findLast(({ nodeType }) => nodeType === Node.TEXT_NODE);
      if (digits === undefined || pen === null) throw new Error('no digits to measure');
      const text = document.createRange();
      text.selectNodeContents(digits);
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(counts);
      const content = digits.textContent ?? '';
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const line = pen.measureText(content);
      pen.font = `${fontWeight} calc(${fontSize} * ${enlargement}) ${fontFamily}`;
      const ink = pen.measureText(content);
      const { top, bottom } = text.getBoundingClientRect();
      const scale = (bottom - top) / (line.fontBoundingBoxAscent + line.fontBoundingBoxDescent);
      const baseline = top + line.fontBoundingBoxAscent * scale;
      return {
        top: baseline - (ink.actualBoundingBoxAscent * scale) / enlargement,
        bottom: baseline + (ink.actualBoundingBoxDescent * scale) / enlargement,
        baseline,
        fontSize,
      };
    };
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const listLines = (name: Element | null): string[] => {
      const letters = name?.firstChild;
      if (letters === null || letters === undefined) return [];
      const spot = document.createRange();
      const lines = new Map<number, string>();
      let end = 0;
      for (const letter of letters.textContent ?? '') {
        spot.setStart(letters, end);
        end += letter.length;
        spot.setEnd(letters, end);
        const { top } = spot.getBoundingClientRect();
        lines.set(top, `${lines.get(top) ?? ''}${letter}`);
      }
      return [...lines.values()];
    };
    return [...document.querySelectorAll('button[data-seat]')].map((seat) => {
      const frame = seat.getBoundingClientRect();
      const card = seat.querySelector('[data-hand-count] svg *')?.getBoundingClientRect();
      const [points, held] = [...seat.querySelectorAll('[data-points], [data-hand-count]')].map(
        measureInk,
      );
      const face = seat.querySelector('[data-seat-face]')?.getBoundingClientRect();
      if (face === undefined || points === undefined || held === undefined)
        throw new Error('a seat has no face or no counts');
      return {
        seat: Number(seat.getAttribute('data-seat')),
        isOpen: seat.getAttribute('aria-current') === 'true',
        height: frame.height,
        left: frame.left,
        right: frame.right,
        layout: {
          face: [face.width, face.height, face.top].map(round),
          points: [points.fontSize, round(points.baseline)],
          cards: [held.fontSize, round(held.baseline), round(card?.width ?? 0)],
        },
        nameLines: listLines(seat.querySelector('[data-seat-name]')),
        pointsOffCentre: Math.abs(points.top + points.bottom - frame.top - frame.bottom) / 2,
        cards: Number(seat.querySelector('[data-hand-count]')?.textContent),
        points: Number(seat.querySelector('[data-points]')?.textContent),
      };
    });
  });
}
