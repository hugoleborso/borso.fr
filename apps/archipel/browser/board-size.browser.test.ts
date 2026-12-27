import type { DicePair } from '@domain/dice.types';
import type { GameState } from '@domain/game-state.types';
import {
  BOARD_FIXTURE_NAMES,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  type BrowserTable,
  dealTo,
  HAND,
  offer,
  openBuild,
  openTable,
  startMain,
  startRush,
  launchStage,
  waitUntilStill,
} from './browser-table.test-utils';
import {
  LONG_NAMED_SEAT,
  measureLogLine,
  measureStrip,
  startPausedRush,
  startWideDiscard,
  startWideRoll,
  WIDEST_DISCARD,
  WIDEST_ROLLS,
} from './narrow-parts.test-utils';

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 375, height: 667 },
  { width: 375, height: 540 },
];
const SMALLEST_PHONE = { width: 320, height: 568 };
const PHONE = { width: 375, height: 667 };
const WIDER_PHONE = { width: 390, height: 844 };
const SIDEWAYS_PHONE = { width: 667, height: 375 };
const TIGHT_VIEWPORTS = [SMALLEST_PHONE, SIDEWAYS_PHONE];
const GAMES = ['base', 'cities'] as const;
const WIDE_TABLE_WIDTH = 1024;
const LEAST_ICON_SIZE = 32;
const TOUCH_REACH = 21.5;
const ROLLS: readonly DicePair[] = [
  [1, 1],
  [1, 2],
  [2, 2],
  [2, 3],
  [3, 3],
  [4, 4],
  [4, 5],
  [5, 5],
  [5, 6],
  [6, 6],
];
const WIDEST_FACE_GAP = 8;
const LEAST_GAP = 5;
const LONGEST_CLOCK_SECONDS = 659;
const LEAST_PADDING = 4;
const MOST_OFF_CENTRE = 0.5;
const LEAST_CARD_SIZE = 10;
const LEAST_NAME_WIDTH = 40;
const STILL_PARTS = ['hand', 'bank', 'action-row'];

const requireStage = launchStage();

async function measureTable(page: Page): Promise<Record<string, unknown>> {
  return await page.evaluate((parts) => {
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const boxOf = (element: Element | null) => {
      const box = element?.getBoundingClientRect();
      return box === undefined ? null : [box.x, box.y, box.width, box.height];
    };
    const board = document.querySelector('[data-board]');
    const listBoxes = (selector: string) => [...document.querySelectorAll(selector)].map(boxOf);
    return {
      board: boxOf(board),
      zoom: board?.querySelector('svg')?.getAttribute('viewBox'),
      seats: listBoxes('button[data-seat]'),
      strip: listBoxes('[data-testid=board-top-strip] button'),
      cards: listBoxes('[data-testid=hand] > *').map((box) => [box?.[0], box?.[2]]),
      parts: parts.map((part) => boxOf(document.querySelector(`[data-testid=${part}]`))),
      scrolled: [document.documentElement.scrollHeight, document.documentElement.scrollWidth],
    };
  }, STILL_PARTS);
}

async function openStage(state: GameState, viewport: { width: number; height: number }) {
  const { address, browser } = requireStage();
  return await openTable(browser, address, state, viewport);
}

function startClocked(name: (typeof GAMES)[number]): GameState {
  const opening = startMain(name, 0);
  const deadline = new Date(Date.now() + LONGEST_CLOCK_SECONDS * 1000).toISOString();
  const eventDie = name === 'cities' ? 'trade' : null;
  const roll = { dice: [4, 4], eventDie, revision: opening.revision, roller: 0 } as const;
  return {
    ...opening,
    settings: { ...opening.settings, turnTimerSeconds: 600 },
    deadlines: [{ kind: 'turn-timer', seat: 0, at: deadline }],
    diceHistory: [...opening.diceHistory, roll],
  };
}

async function measureOnce({ page }: BrowserTable, shown: string) {
  await page.locator(shown).first().waitFor();
  await waitUntilStill(page);
  return await measureTable(page);
}

async function readClippedLine(page: Page): Promise<string | null> {
  return await page.evaluate(() => {
    const button = document.querySelector('[data-testid=log-button]');
    if (button === null) return null;
    const box = button.getBoundingClientRect();
    const isCut = [...button.querySelectorAll('[data-testid=log-gain], .truncate')].some((part) => {
      const { top, bottom, right } = part.getBoundingClientRect();
      return top < box.top || bottom > box.bottom || right > box.right;
    });
    return isCut ? button.textContent : null;
  });
}

async function measureWidestFaceGap(page: Page): Promise<number> {
  return await page.evaluate(() => {
    const gains = [...document.querySelectorAll('[data-testid=log-button] [data-testid=log-gain]')];
    const gaps = gains.flatMap((gain) => {
      const [seat, card] = gain.children;
      const face = seat?.matches('[data-card]') === false ? seat.firstElementChild : null;
      if (face === null || card === undefined) return [];
      return [card.getBoundingClientRect().left - face.getBoundingClientRect().right];
    });
    return Math.max(0, ...gaps);
  });
}

const pressCard = async (page: Page) =>
  await page.locator('[data-testid=hand] [data-card=wood]').first().click();

describe.each([...VIEWPORTS, ...TIGHT_VIEWPORTS])(
  'a draft on a window of $width x $height px',
  (viewport) => {
    it.each(GAMES)('holds its actions whole, above the hand, in a %s game', async (name) => {
      const table = await openStage(startMain(name, 0), viewport);
      await pressCard(table.page);
      await waitUntilStill(table.page);
      const { tray, hand, actions } = await table.page.evaluate(() => {
        // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
        const boxOf = (selector: string) => {
          const box = document.querySelector(selector)?.getBoundingClientRect();
          if (box === undefined) throw new Error(`nothing is drawn as ${selector}`);
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        };
        const buttons = document.querySelectorAll('[data-testid=trade-actions] button');
        return {
          tray: boxOf('[data-testid=trade-tray]'),
          hand: boxOf('[data-testid=hand]'),
          actions: [...buttons].map((button) => {
            const { left, right, top, bottom } = button.getBoundingClientRect();
            const isCut = button.scrollWidth > button.clientWidth;
            return { left, right, top, bottom, isCut };
          }),
        };
      });
      expect(tray.bottom).toBeLessThanOrEqual(hand.top);
      expect(actions).toHaveLength(3);
      for (const { left, right, top, bottom, isCut } of actions) {
        expect(isCut).toBe(false);
        expect([left >= tray.left, right <= tray.right]).toEqual([true, true]);
        expect([top >= tray.top, bottom <= tray.bottom]).toEqual([true, true]);
      }
      await table.close();
    });
  },
);

describe.each(VIEWPORTS)('the board on a window of $width by $height px', (viewport) => {
  it.each(GAMES)('fills a window that never scrolls, in a %s game', async (name) => {
    const table = await openStage(startMain(name, 0), viewport);
    const { scrolled, zoom } = await measureTable(table.page);
    expect(zoom).toEqual(expect.any(String));
    expect(scrolled).toEqual([viewport.height, viewport.width]);
    await table.close();
  });

  it.each(GAMES)('stays still through an incoming offer in a %s game', async (name) => {
    const table = await openStage(startMain(name, 1), viewport);
    const before = await measureTable(table.page);
    await table.play(1, offer(1));
    expect(await measureOnce(table, '[data-testid=trade-tray]')).toEqual(before);
    await pressCard(table.page);
    await table.page.keyboard.press('Escape');
    await table.page.getByRole('button', { name: 'Refuser' }).click();
    await table.page.locator('[data-testid=trade-tray]').waitFor({ state: 'detached' });
    expect(await measureTable(table.page)).toEqual(before);
    await table.close();
  });

  it('stays still through two offers of a rush', async () => {
    const table = await openStage(startRush(), viewport);
    const before = await measureTable(table.page);
    await table.play(1, offer(1));
    expect(await measureOnce(table, '[data-testid=rush-offer]')).toEqual(before);
    await table.play(2, offer(2));
    expect(await measureOnce(table, '[data-testid=rush-offer]')).toEqual(before);
    for (const left of [1, 0]) {
      await table.page.getByRole('button', { name: 'Refuser' }).click();
      await expect.poll(() => table.sent.length).toBe(2 - left);
    }
    await table.page.locator('[data-testid=rush-offer]').waitFor({ state: 'detached' });
    expect(await measureTable(table.page)).toEqual(before);
    await table.close();
  });

  it.each(GAMES)('stays still through an own draft and an own offer in a %s game', async (name) => {
    const table = await openStage(startMain(name, 0), viewport);
    const before = await measureTable(table.page);
    await pressCard(table.page);
    expect(await measureOnce(table, '[data-testid=trade-tray]')).toEqual(before);
    await table.page.keyboard.press('Escape');
    await table.play(0, offer(0));
    expect(await measureOnce(table, '[data-answer]')).toEqual(before);
    const [sent] = table.read().trades;
    if (sent === undefined) throw new Error('no offer is open');
    const counter = { kind: 'counter', give: { ore: 1 }, receive: { wood: 2 } } as const;
    await table.play(1, { type: 'answer-trade', offer: sent.id, answer: counter });
    expect(await measureOnce(table, '[data-answer=counter]')).toEqual(before);
    await table.close();
  });

  it('stays still through a purchase waiting for its confirmation', async () => {
    const table = await openStage(startMain('base', 0), viewport);
    const before = await measureTable(table.page);
    await openBuild(table.page);
    await table.page.locator('[data-build]').last().click();
    expect(await measureOnce(table, '[data-testid=confirm-bar]')).toEqual(before);
    await table.page.locator('[data-testid=confirm-bar] button').last().click();
    await table.page.locator('[data-testid=confirm-bar]').waitFor({ state: 'detached' });
    expect(await measureTable(table.page)).toEqual(before);
    await table.close();
  });

  it.each(GAMES)(
    'stays still under the pieces, whole in the window, in a %s game',
    async (name) => {
      const table = await openStage(startMain(name, 0), viewport);
      const before = await measureTable(table.page);
      await openBuild(table.page);
      await waitUntilStill(table.page);
      expect(await measureTable(table.page)).toEqual(before);
      const panel = table.page.locator('[role=dialog]');
      expect(
        await panel.evaluate((dialog) => {
          const { top, bottom, left, right } = dialog.getBoundingClientRect();
          const isScrolled = dialog.scrollHeight > dialog.clientHeight;
          return [top < 0, left < 0, bottom > innerHeight, right > innerWidth, isScrolled];
        }),
      ).toEqual([false, false, false, false, false]);
      await table.page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      await table.close();
    },
  );

  it('stays still from the setup to the first turn', async () => {
    const setup = driveFixtureGame(makeFixtureSettings('base'), 'setup');
    const table = await openStage(setup, viewport);
    const { seats: _closed, ...before } = await measureTable(table.page);
    const turn = { seat: 0, number: 1, hasRolled: false, buildWindow: null } as const;
    const revision = setup.revision + 1;
    await table.show({ ...setup, phase: 'roll', setup: null, turn, revision });
    expect(await measureOnce(table, 'button[data-seat="0"][aria-current=true]')).toMatchObject(
      before,
    );
    await table.close();
  });

  it.each(GAMES)(
    'keeps the board still while each seat opens in its turn, in a %s game',
    async (name) => {
      const opening = startMain(name, 0);
      const table = await openStage(opening, viewport);
      const { seats: _open, ...before } = await measureTable(table.page);
      for (const seat of [1, 2, 3, 0] as const) {
        const turn = { seat, number: 41, hasRolled: true, buildWindow: null } as const;
        await table.show({ ...opening, turn, revision: table.read().revision + 1 });
        const played = `button[data-seat="${seat}"][aria-current=true]`;
        expect(await measureOnce(table, played)).toMatchObject(before);
      }
      await table.close();
    },
  );

  it('stays still through a steal the server settles alone', async () => {
    const opening = startMain('base', 0);
    const table = await openStage(opening, viewport);
    const before = await measureTable(table.page);
    const pending = [{ kind: 'steal', seat: 0, victims: [1] }] as const;
    const revision = opening.revision + 1;
    await table.show({ ...opening, phase: 'awaiting-decisions', pending, revision });
    expect(await table.page.locator('[role=dialog]').count()).toBe(0);
    expect(await measureTable(table.page)).toEqual(before);
    await table.close();
  });

  it('holds the cards of a new roll for a second, and moves nothing when they land', async () => {
    const opening = startMain('base', 0);
    const table = await openStage(opening, viewport);
    await table.page.emulateMedia({ reducedMotion: 'no-preference' });
    const before = await measureTable(table.page);
    const wood = table.page.locator('[data-testid=hand] [data-card=wood]');
    const held = await wood.textContent();
    const revision = opening.revision + 1;
    const roll = { dice: [4, 4], eventDie: null, revision, roller: 0 } as const;
    const richer = dealTo(opening, { ...HAND, wood: 7 });
    await table.show({ ...richer, diceHistory: [...opening.diceHistory, roll] });
    expect(await table.page.locator('[data-roll-hold]').count()).toBe(1);
    expect(await wood.textContent()).toBe(held);
    await table.page.locator('[data-roll-hold]').waitFor({ state: 'detached' });
    expect(await wood.textContent()).not.toBe(held);
    expect(await measureTable(table.page)).toEqual(before);
    await table.close();
  });

  it('draws build icons of 32 px or more', async () => {
    const table = await openStage(startMain('cities', 0), viewport);
    await openBuild(table.page);
    await waitUntilStill(table.page);
    const icons = table.page.locator('[data-build] > span:first-child svg');
    const widths = await icons.evaluateAll((all) =>
      all.map((icon) => icon.getBoundingClientRect().width),
    );
    expect(widths.length).toBeGreaterThan(0);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(LEAST_ICON_SIZE);
    await table.close();
  });

  it('keeps the bubble of every spot whole inside the board', async () => {
    const table = await openStage(startMain('cities', 0), viewport);
    const board = await table.page.locator('[data-board]').boundingBox();
    const spots = table.page.locator('[data-board] g[role=button]');
    const choice = table.page.locator('[data-testid=board-choice]');
    const count = await spots.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      await spots.nth(index).press('Enter');
      await choice.waitFor();
      await waitUntilStill(table.page);
      const bubble = await choice.boundingBox();
      if (board === null || bubble === null) throw new Error('nothing to measure');
      expect(bubble.x).toBeGreaterThanOrEqual(board.x);
      expect(bubble.y).toBeGreaterThanOrEqual(board.y);
      expect(bubble.x + bubble.width).toBeLessThanOrEqual(board.x + board.width);
      expect(bubble.y + bubble.height).toBeLessThanOrEqual(board.y + board.height);
      await table.page.keyboard.press('Escape');
      await choice.waitFor({ state: 'detached' });
    }
    await table.close();
  });
});

describe.each([...VIEWPORTS, SMALLEST_PHONE])(
  'the latest line of the log on a window of $width by $height px',
  (viewport) => {
    it.each(BOARD_FIXTURE_NAMES)(
      'shows the whole log line of every roll of a %s game',
      async (name) => {
        const table = await openStage(dealTo(startMain(name, 1), {}), viewport);
        const shapes = table.page.locator('[data-testid=log-button][data-shape=wide]');
        expect(await shapes.count()).toBe(viewport.width >= WIDE_TABLE_WIDTH ? 0 : 1);
        const lines: (string | null)[] = [];
        const gains: number[] = [];
        const gaps: number[] = [];
        for (const dice of ROLLS) {
          const { turn, revision, ...rest } = table.read();
          if (turn === null) throw new Error('nobody plays');
          const opening = { ...turn, seat: 1, hasRolled: false } as const;
          await table.show({ ...rest, phase: 'roll', turn: opening, revision: revision + 1 });
          await table.play(1, { type: 'roll' }, { dice, eventDie: 'trade', progressCards: [] });
          gains.push(await table.page.locator('[data-testid=log-gain]').count());
          lines.push(await readClippedLine(table.page));
          gaps.push(await measureWidestFaceGap(table.page));
        }
        expect(Math.max(...gains)).toBeGreaterThan(0);
        expect(lines.filter((line) => line !== null)).toEqual([]);
        expect(Math.max(...gaps)).toBeLessThanOrEqual(WIDEST_FACE_GAP);
        await table.close();
      },
    );
  },
);

describe.each([SMALLEST_PHONE, PHONE, WIDER_PHONE, SIDEWAYS_PHONE])(
  'the widest latest line of the log on a window of $width by $height px',
  (viewport) => {
    it.each(WIDEST_ROLLS)('holds a roll of $name inside its pill', async (roll) => {
      const table = await openStage(startWideRoll(roll), viewport);
      const { dice, cards } = roll;
      const outcome = { dice, eventDie: 'trade', progressCards: [] } as const;
      await table.play(LONG_NAMED_SEAT, { type: 'roll' }, outcome);
      const line = await measureLogLine(table.page);
      expect(line).toMatchObject({ faults: [], cards, faces: 5 });
      expect(line.leastCard).toBeGreaterThanOrEqual(LEAST_CARD_SIZE);
      expect(line.nameWidth).toBeGreaterThanOrEqual(LEAST_NAME_WIDTH);
      await table.close();
    });

    it('holds two cards of each kind put back inside its pill', async () => {
      const table = await openStage(startWideDiscard(), viewport);
      await table.play(LONG_NAMED_SEAT, { type: 'discard', cards: WIDEST_DISCARD });
      const line = await measureLogLine(table.page);
      expect(line).toMatchObject({ faults: [], cards: 16 });
      expect(line.leastCard).toBeGreaterThanOrEqual(LEAST_CARD_SIZE);
      await table.close();
    });
  },
);

describe.each([...VIEWPORTS, ...TIGHT_VIEWPORTS])(
  'the strip above the board on a window of $width x $height px',
  (viewport) => {
    it.each([
      {
        name: 'the longest clock and two dice',
        start: () => startClocked('base'),
        count: 5,
        paused: 0,
      },
      {
        name: 'the longest clock and three dice',
        start: () => startClocked('cities'),
        count: 6,
        paused: 0,
      },
      {
        name: 'the pause of a rush and two dice',
        start: () => startPausedRush('base'),
        count: 5,
        paused: 3,
      },
      {
        name: 'the pause of a rush and three dice',
        start: () => startPausedRush('cities'),
        count: 6,
        paused: 3,
      },
    ])(
      'gives each button a touch area of 44 px and holds every part apart, the pause at mid-height, with $name',
      async ({ start, count, paused }) => {
        const table = await openStage(start(), viewport);
        const strip = table.page.locator('[data-testid=board-top-strip]');
        const buttons = strip.locator('button');
        expect(await buttons.count()).toBe(2);
        const missed = await buttons.evaluateAll(
          (all, reach) =>
            all.flatMap((button) => {
              const { left, top, width, height } = button.getBoundingClientRect();
              const [x, y] = [left + width / 2, top + height / 2];
              const edges = [
                [x - reach, y],
                [x + reach, y],
                [x, y - reach],
                [x, y + reach],
              ] as const;
              return edges.filter(([across, down]) => {
                const hit = document.elementFromPoint(across, down);
                return hit === null || !button.contains(hit);
              });
            }),
          TOUCH_REACH,
        );
        expect(missed).toEqual([]);
        const parts = await measureStrip(table.page);
        expect(parts.count).toBe(count);
        expect(parts.leastGap).toBeGreaterThanOrEqual(LEAST_GAP);
        expect(parts.leastPadding).toBeGreaterThanOrEqual(LEAST_PADDING);
        expect(parts.drawnInThePause).toBe(paused);
        expect(parts.farthestOffCentre).toBeLessThanOrEqual(MOST_OFF_CENTRE);
        expect(parts.roomAtTheRight).toBeGreaterThanOrEqual(0);
        await table.close();
      },
    );
  },
);
