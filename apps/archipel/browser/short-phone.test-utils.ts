import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import type { ReplayView } from '@domain/views/replay-view.types';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import type { PlayerView } from '@site/lib/account/account.queries';
import type { StatisticsAnswer } from '@site/lib/history/history.queries';
import type { Browser, Page } from 'playwright';
import { type ViewportSize, waitUntilStill } from './browser-table.test-utils';

const MISSING_STATUS = 404;
const REFUSED_STATUS = 409;
const LONG_NAME = 'Maximilienne-Alexandrine';
const COLOURS: readonly PlayerColour[] = ['red', 'blue', 'white', 'purple', 'green', 'orange'];
const SEATS = [0, 1, 2, 3, 4, 5] as const satisfies readonly SeatIndex[];
const DICE_SUMS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const EVENING = '2026-12-21T18:00:00.000Z';

const GUEST: PlayerView = {
  id: 'p0',
  nickname: LONG_NAME,
  colour: 'blue',
  isGuest: true,
  email: null,
  signInMethods: [],
};

const LONGEST_EMAIL_OWNER: PlayerView = {
  ...GUEST,
  isGuest: false,
  email: `${'w'.repeat(64)}@${'w'.repeat(178)}.fr`,
  signInMethods: ['password'],
};

const STATISTICS: StatisticsAnswer = {
  code: 'KX7PQ',
  mode: 'classic',
  expansions: [],
  startedAt: EVENING,
  finishedAt: EVENING,
  groupId: null,
  groupOffer: 'make',
  seats: SEATS.map((seat) => ({
    seat,
    kind: 'human',
    nickname: LONG_NAME,
    colour: COLOURS[seat] ?? 'red',
    botLevel: null,
    points: 10,
  })),
  statistics: {
    rollCount: 128,
    turnCount: 128,
    durationSeconds: 5400,
    winner: 0,
    finalPoints: SEATS.map(() => 10),
    dice: DICE_SUMS.map((sum) => ({ sum, rolled: sum, expected: 6 })),
    tallies: SEATS.map((seat) => ({
      seat,
      received: { wood: 21, brick: 18, wheat: 27, wool: 19, ore: 24 },
      lostToBlocker: 12,
      lostToDiscard: 14,
      tradesWithPlayers: 11,
      tradesWithBank: 10,
    })),
    longestRoad: { seat: 0, size: 14 },
    largestArmy: { seat: 2, size: 5 },
    pointsOverTime: [],
    keyMoments: DICE_SUMS.map((turn) => ({ revision: turn, turn, seat: 0, kind: 'longest-road' })),
  },
};

const REPLAY: ReplayView = {
  revision: 0,
  state: createInitialState(makeFixtureSettings('base')),
  records: [],
};

const ANSWERS: Readonly<Record<string, { readonly status?: number; readonly json: unknown }>> = {
  '/api/config': { json: { websocketUrl: null } },
  '/api/accounts/config': { json: { googleClientId: 'client' } },
  '/api/accounts/sign-up': { status: REFUSED_STATUS, json: { error: 'email-taken' } },
  '/api/games/KX7PQ/statistics': { json: STATISTICS },
  '/api/games/KX7PQ/replay': { json: { code: 'KX7PQ', replay: REPLAY } },
};

const pressUntilGone = async (page: Page, name: string) => {
  const button = page.getByRole('button', { name, exact: true }).first();
  while ((await button.count()) > 0) await button.click();
};

export const SCREENS: readonly {
  readonly name: string;
  readonly path: string;
  readonly player?: PlayerView;
  readonly prepare?: (page: Page) => Promise<void>;
}[] = [
  { name: 'the rules of a new game', path: 'new' },
  {
    name: 'the seats of a new game full of robots',
    path: 'new/seats',
    prepare: async (page) => {
      await pressUntilGone(page, 'Ajouter un siège');
      await pressUntilGone(page, 'Mettre un robot');
    },
  },
  { name: 'the settings', path: 'settings' },
  {
    name: 'a refused sign-up',
    path: 'account',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Pas de compte ? En créer un' }).click();
      await page.locator('[name=email]').fill('maximilienne@example.org');
      await page.locator('[name=password]').fill('twelve-letters');
      await page.locator('form button[type=submit]').click();
      await page.getByRole('alert').first().waitFor();
    },
  },
  { name: 'a profile with the longest address', path: 'account', player: LONGEST_EMAIL_OWNER },
  { name: 'the dice of a finished game', path: 'history/KX7PQ/stats' },
  {
    name: 'the exchanges of a finished game',
    path: 'history/KX7PQ/stats',
    prepare: async (page) => {
      await page.getByRole('tab', { name: 'Ressources' }).click();
      await page.getByRole('tab', { name: 'Ressources', selected: true }).waitFor();
    },
  },
  {
    name: 'the summary of a finished game just shared',
    path: 'history/KX7PQ',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Partager' }).click();
      await page.getByRole('status').waitFor();
    },
  },
];

export async function openScreen(
  browser: Browser,
  address: string,
  { path, player = GUEST, prepare }: (typeof SCREENS)[number],
  viewport: ViewportSize,
): Promise<Page> {
  const page = await browser.newPage({
    viewport,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    locale: 'fr-FR',
  });
  await page.route('https://accounts.google.com/**', async (route) => {
    await route.abort();
  });
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const answers: typeof ANSWERS = { ...ANSWERS, '/api/me': { json: { player } } };
      const { status = 200, json } = answers[new URL(route.request().url()).pathname] ?? {
        status: MISSING_STATUS,
        json: {},
      };
      await route.fulfill({ status, json });
    },
  );
  await page.goto(new URL(path, address).href);
  await page.waitForLoadState('networkidle');
  await prepare?.(page);
  await waitUntilStill(page);
  return page;
}

export interface ScreenFit {
  readonly scrolling: readonly string[];
  readonly fewestWholeRows: number;
  readonly unreachable: readonly string[];
  readonly controls: Readonly<Record<string, readonly [number, number]>>;
  readonly smallestText: number;
  readonly heights: readonly number[];
}

export async function measureFit(page: Page): Promise<ScreenFit> {
  return await page.evaluate(() => {
    const root = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body;
    const overflowing = [document.documentElement, ...document.querySelectorAll('body *')].filter(
      (element) =>
        (element === document.documentElement ||
          /auto|scroll/.test(getComputedStyle(element).overflowY)) &&
        (element.scrollHeight > element.clientHeight + 1 ||
          element.scrollWidth > element.clientWidth + 1),
    );
    const lists = overflowing.filter((element) => element.matches('ul, ol'));
    const wholeRows = lists.map((list) => {
      const { top, bottom } = list.getBoundingClientRect();
      const rows = [...list.children].map((row) => row.getBoundingClientRect());
      return rows.filter((row) => row.top >= top - 1 && row.bottom <= bottom + 1).length;
    });
    const buttons = [
      ...root.querySelectorAll<HTMLElement>('button, a[href], input:not(.sr-only)'),
    ].filter((button) => button.checkVisibility({ visibilityProperty: true }));
    const seen = new Map<string, number>();
    const controls = buttons.map((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const label = button.ariaLabel ?? button.getAttribute('name') ?? button.textContent;
      const rank = seen.get(label) ?? 0;
      seen.set(label, rank + 1);
      const top = document.elementFromPoint(x + width / 2, y + height / 2);
      const isInside = y >= 0 && y + height <= innerHeight && x >= 0 && x + width <= innerWidth;
      return {
        name: `${label} ${rank}`,
        size: [Math.round(width), Math.round(height)] as const,
        isReachable: isInside && button.contains(top),
      };
    });
    const texts = [...document.querySelectorAll('body *')].filter(
      (element) =>
        element.closest('svg') === null &&
        [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '',
        ),
    );
    const blocks = document.querySelectorAll(
      '[data-page-shell] :is(header, section, h1, h2, li, label, figure, table, span, p)',
    );
    return {
      scrolling: overflowing
        .filter((element) => !lists.includes(element))
        .map(({ tagName }) => tagName),
      fewestWholeRows: Math.min(...wholeRows),
      unreachable: controls.filter(({ isReachable }) => !isReachable).map(({ name }) => name),
      controls: Object.fromEntries(controls.map(({ name, size }) => [name, size])),
      smallestText: Math.min(
        ...texts.map((element) => Number.parseFloat(getComputedStyle(element).fontSize)),
      ),
      heights: [...blocks].map((block) => block.getBoundingClientRect().height),
    };
  });
}

export async function listOutOfReach(page: Page): Promise<readonly string[]> {
  return await page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        'button, a[href], input:not(.sr-only), [data-board]',
      ),
    ].filter((control) => control.checkVisibility({ visibilityProperty: true }));
    const lost = controls.filter((control) => {
      control.scrollIntoView({ block: 'center' });
      const box = control.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const isInWindow =
        box.top >= -1 &&
        box.bottom <= innerHeight + 1 &&
        box.left >= -1 &&
        box.right <= innerWidth + 1;
      return !isInWindow || !control.contains(top);
    });
    const clipped = [...document.querySelectorAll<HTMLElement>('button')].filter(
      (button) =>
        getComputedStyle(button).overflowX === 'hidden' &&
        button.scrollWidth > button.clientWidth + 1,
    );
    const sideways = [document.documentElement, ...document.querySelectorAll('main')].filter(
      (element) => element.scrollWidth > element.clientWidth + 1,
    );
    return [...lost, ...clipped, ...sideways].map(
      (element) => element.ariaLabel ?? `${element.tagName} ${element.textContent}`,
    );
  });
}
