import { requireSeat } from '@domain/rules/game-access.core';
import {
  type AbsenceSummary,
  BUILT_PIECES,
  type TableSeat,
} from '@domain/views/live-message.types';
import { fileURLToPath } from 'node:url';
import type { Action, ActionRecord, RandomOutcome } from '@domain/action.types';
import type { HandCardCounts } from '@domain/board/board.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { reduceRecord } from '@domain/reduce.core';
import { act, makeRecord, withHand } from '@domain/rules/game-fixture.test-utils';
import { scheduleRushRoll } from '@domain/rush/rush-clock.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import {
  type BoardFixtureName,
  driveFixtureGame,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { composeSeatTokenKey } from '@site/lib/device-profile.core';
import { type Browser, chromium, type Page, type Route } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';

export const HAND = { wood: 4, brick: 4, wheat: 4, wool: 4, ore: 4 };
const TERMS = { give: { wood: 1 }, receive: { ore: 1 } };
const LATER_THAN_THE_TEST = '2099-12-21T00:00:00.000Z';
const CODE = 'KX7PQ';
const OWN_SEAT: SeatIndex = 0;
const DRAWN = { developmentCard: 'knight' } as const;
const SITE_CONFIG = fileURLToPath(new URL('../vite.config.ts', import.meta.url));
const SITE_CACHE = fileURLToPath(new URL('../node_modules/.vite-browser', import.meta.url));
const REFUSED_STATUS = 409;
const MISSING_STATUS = 404;

export const TABLE_COLOURS: readonly PlayerColour[] = [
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

export async function launchWithoutLiveSea(): Promise<Browser> {
  return await chromium.launch({ args: ['--disable-3d-apis'] });
}

export async function startSite(): Promise<{ server: ViteDevServer; address: string }> {
  const server = await createServer({
    configFile: SITE_CONFIG,
    cacheDir: SITE_CACHE,
    logLevel: 'error',
    server: { port: 0, proxy: {} },
  });
  await server.listen();
  const address = server.resolvedUrls?.local[0];
  if (address === undefined) throw new Error('The site server has no address');
  return { server, address };
}

function seatTable(state: GameState, colours: readonly PlayerColour[]): TableSeat[] {
  return state.seats.map(({ seat }) => ({
    seat,
    kind: 'human',
    nickname: NICKNAMES[seat] ?? '',
    colour: colours[seat] ?? 'red',
    bot: null,
    isReady: true,
  }));
}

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
  colours: readonly PlayerColour[] = TABLE_COLOURS,
  reducedMotion: 'reduce' | 'no-preference' = 'reduce',
): Promise<BrowserTable> {
  let state = opening;
  let log: readonly ActionRecord[] = [];
  const sent: Action[] = [];
  const context = await browser.newContext({
    viewport,
    serviceWorkers: 'block',
    reducedMotion,
    locale: 'fr-FR',
  });
  const page = await context.newPage();
  const answer = () => ({
    code: CODE,
    status: 'live',
    hostSeat: OWN_SEAT,
    rematchCode: null,
    groupId: null,
    table: seatTable(state, colours),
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
    else if (path === `/api/games/${CODE}/actions`) await playSent(route);
    else if (path.startsWith(`/api/games/${CODE}`)) await route.fulfill({ json: answer() });
    else await route.fulfill({ status: MISSING_STATUS, json: {} });
  });
  await page.addInitScript((key) => {
    localStorage.setItem(key, 'token');
  }, composeSeatTokenKey(CODE));
  await page.goto(new URL(CODE, address).href);
  await page.locator('[data-board] [role=button], [data-board] image').first().waitFor();
  const show = async (next: GameState) => {
    state = next;
    const answered = page.waitForResponse((response) => response.url().endsWith(`/games/${CODE}`));
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await answered;
    await page.waitForTimeout(100);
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
      await context.close();
    },
  };
}

export async function waitUntilStill(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    const drawn = [...document.querySelectorAll('image')].map(({ href }) =>
      Object.assign(new Image(), { src: href.baseVal }).decode(),
    );
    await Promise.all([document.fonts.ready, ...drawn, ...ending.map(({ finished }) => finished)]);
  });
}

export async function openBuild(page: Page): Promise<void> {
  await page.locator('[data-testid=build-button]').click();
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

export function startRush(): GameState {
  const opening = startMain('base', 0);
  const settings = { ...opening.settings, mode: 'rush' } as const;
  const rush = { interval: 9, votedDone: [], nextBlockerMover: 0 } as const;
  return scheduleRushRoll({ ...opening, settings }, rush, LATER_THAN_THE_TEST);
}

export function offer(from: SeatIndex): Action {
  const recipients = ([0, 1, 2, 3] as const).filter((seat) => seat !== from);
  return { type: 'offer-trade', ...TERMS, recipients };
}

export async function measureSeats(page: Page) {
  return await page.evaluate(() => {
    const seats = [...document.querySelectorAll('button[data-seat]')];
    return seats.map((seat) => {
      const frame = seat.getBoundingClientRect();
      const parts = [
        ...seat.querySelectorAll(
          '[data-seat-face], [data-seat-name], [data-points], [data-hand-count]',
        ),
      ].map((part) => {
        const text = document.createRange();
        text.selectNodeContents(part);
        const { top, bottom } = part.getBoundingClientRect();
        const { left, right } = text.getBoundingClientRect();
        return {
          name: part
            .getAttributeNames()
            .filter((key) => key.startsWith('data-'))
            .join(' '),
          left,
          right,
          top,
          bottom,
        };
      });
      const spilled = parts.filter(
        ({ left, right, top, bottom }) =>
          left < frame.left || right > frame.right || top < frame.top || bottom > frame.bottom,
      );
      const overlaps = parts.flatMap((one, index) =>
        parts
          .slice(index + 1)
          .filter(
            (other) =>
              one.left < other.right &&
              other.left < one.right &&
              one.top < other.bottom &&
              other.top < one.bottom,
          )
          .map((other) => `${one.name} over ${other.name}`),
      );
      return {
        seat: Number(seat.getAttribute('data-seat')),
        isOpen: seat.getAttribute('aria-current') === 'true',
        top: frame.top,
        height: frame.height,
        isInside: frame.left >= 0 && frame.right <= innerWidth,
        cards: Number(seat.querySelector('[data-hand-count]')?.textContent),
        points: Number(seat.querySelector('[data-points]')?.textContent),
        faults: [...spilled.map(({ name }) => `${name} spills`), ...overlaps],
      };
    });
  });
}
