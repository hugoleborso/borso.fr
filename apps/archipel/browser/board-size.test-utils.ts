import type { DicePair } from '@domain/dice.types';
import type { GameState } from '@domain/game-state.types';
import {
  BOARD_FIXTURE_NAMES,
  driveFixtureGame,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  type BrowserTable,
  dealTo,
  HAND,
  offer,
  openTable,
  startMain,
  startRush,
  type ViewportSize,
} from './browser-table.test-utils';

const GAMES = ['base', 'cities'] as const;
const WIDE_TABLE_WIDTH = 1024;
const WIDE_ICON_SIZE = 32;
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
const STILL_PARTS = ['hand', 'bottom-row', 'bank', 'log-strip'];

const stage: { browser: Browser | null } = { browser: null };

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
      panels: listBoxes('button[data-seat]'),
      names: listBoxes('button[data-seat] .truncate'),
      ownTile: listBoxes('[data-own-tile]'),
      cards: listBoxes('[data-testid=hand] > *').map((box) => [box?.[0], box?.[2]]),
      parts: parts.map((part) => boxOf(document.querySelector(`[data-testid=${part}]`))),
      scrolled: [document.documentElement.scrollHeight, document.documentElement.scrollWidth],
    };
  }, STILL_PARTS);
}

async function openStage(state: GameState, viewport: ViewportSize) {
  if (stage.browser === null) throw new Error('nothing is started');
  return await openTable(stage.browser, inject('siteAddress'), state, viewport);
}

async function measureOnce({ page }: BrowserTable, shown: string) {
  await page.locator(shown).first().waitFor();
  return await measureTable(page);
}

async function readClippedLine(page: Page): Promise<string | null> {
  return await page.evaluate(() => {
    const strip = document.querySelector('[data-testid=log-strip] button');
    if (strip === null) return null;
    const box = strip.getBoundingClientRect();
    const isCut = [...strip.querySelectorAll('[data-testid=log-gain], .truncate')].some((part) => {
      const { top, bottom, right } = part.getBoundingClientRect();
      return top < box.top || bottom > box.bottom || right > box.right;
    });
    return isCut ? strip.textContent : null;
  });
}

const pressCard = async (page: Page) =>
  await page.locator('[data-testid=hand] [data-card=wood]').first().click();

export function describeBoardOn(viewport: ViewportSize): void {
  describe(`the board on a window of ${viewport.width} by ${viewport.height} px`, () => {
    beforeAll(async () => {
      stage.browser = await chromium.launch();
    });

    afterAll(async () => {
      await stage.browser?.close();
    });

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

    it.each(GAMES)(
      'stays still through an own draft and an own offer in a %s game',
      async (name) => {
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
      },
    );

    it('stays still through a purchase waiting for its confirmation', async () => {
      const table = await openStage(startMain('base', 0), viewport);
      const before = await measureTable(table.page);
      await table.page.locator('[data-testid=bottom-row] > button').last().click();
      expect(await measureOnce(table, '[data-testid=confirm-bar]')).toEqual(before);
      await table.page.locator('[data-testid=confirm-bar] button').last().click();
      await table.page.locator('[data-testid=confirm-bar]').waitFor({ state: 'detached' });
      expect(await measureTable(table.page)).toEqual(before);
      await table.close();
    });

    it('stays still from the setup to the first turn', async () => {
      const setup = driveFixtureGame(makeFixtureSettings('base'), 'setup');
      const table = await openStage(setup, viewport);
      const before = await measureTable(table.page);
      const turn = { seat: 0, number: 1, hasRolled: false, buildWindow: null } as const;
      const revision = setup.revision + 1;
      await table.show({ ...setup, phase: 'roll', setup: null, turn, revision });
      expect(await measureOnce(table, '[data-own-tile] [data-turn-mark]')).toEqual(before);
      await table.close();
    });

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

    it.each(BOARD_FIXTURE_NAMES)(
      'shows the whole log line of every roll of a %s game',
      async (name) => {
        const table = await openStage(dealTo(startMain(name, 0), {}), viewport);
        const lines: (string | null)[] = [];
        const gains: number[] = [];
        for (const dice of ROLLS) {
          const { turn, revision, ...rest } = table.read();
          if (turn === null) throw new Error('nobody plays');
          const opening = { ...turn, seat: 0, hasRolled: false } as const;
          await table.show({ ...rest, phase: 'roll', turn: opening, revision: revision + 1 });
          await table.play(0, { type: 'roll' }, { dice, eventDie: 'trade', progressCards: [] });
          gains.push(await table.page.locator('[data-testid=log-gain]').count());
          lines.push(await readClippedLine(table.page));
        }
        expect(Math.max(...gains)).toBeGreaterThan(0);
        expect(lines.filter((line) => line !== null)).toEqual([]);
        await table.close();
      },
    );

    it('draws build icons of 32 px or more on a wide table', async () => {
      const table = await openStage(startMain('cities', 0), viewport);
      const icons = table.page.locator(
        '[data-testid=bottom-row] [data-planning] > span:first-child svg',
      );
      const widths = await icons.evaluateAll((all) =>
        all.map((icon) => icon.getBoundingClientRect().width),
      );
      expect(widths.length).toBeGreaterThan(0);
      const isWide = viewport.width >= WIDE_TABLE_WIDTH;
      expect(Math.min(...widths) >= WIDE_ICON_SIZE).toBe(isWide);
      await table.close();
    });

    it('keeps the bubble of every spot whole inside the board', async () => {
      const table = await openStage(startMain('cities', 0), viewport);
      const board = await table.page.locator('[data-board]').boundingBox();
      const spots = table.page.locator('[data-board] g[role=button]');
      const count = await spots.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        await spots.nth(index).press('Enter');
        const bubble = await table.page.locator('[data-testid=board-choice]').boundingBox();
        if (board === null || bubble === null) throw new Error('nothing to measure');
        expect(bubble.x).toBeGreaterThanOrEqual(board.x);
        expect(bubble.y).toBeGreaterThanOrEqual(board.y);
        expect(bubble.x + bubble.width).toBeLessThanOrEqual(board.x + board.width);
        expect(bubble.y + bubble.height).toBeLessThanOrEqual(board.y + board.height);
        await table.page.keyboard.press('Escape');
      }
      await table.close();
    });
  });
}
