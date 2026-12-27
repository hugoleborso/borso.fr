import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  type BrowserTable,
  dealTo,
  HAND,
  offer,
  openBuild,
  startMain,
  startRush,
  type ViewportSize,
  waitUntilStill,
} from './browser-table.test-utils';
import { measureEveryChoice, SPOTS } from './board-choice.test-utils';
import { useStage } from './table-stage.test-utils';

const GAMES = ['base', 'cities'] as const;
const LEAST_ICON_SIZE = 32;
const STILL_PARTS = ['hand', 'bank', 'action-row'];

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

async function measureOnce({ page }: BrowserTable, shown: string) {
  await page.locator(shown).first().waitFor();
  await waitUntilStill(page);
  return await measureTable(page);
}

const pressCard = async (page: Page) =>
  await page.locator('[data-testid=hand] [data-card=wood]').first().click();

// @FollowsBlueprint test-exhaustive-domain
export function describeBoardOn(viewport: ViewportSize): void {
  describe(`the board on a window of ${viewport.width} by ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it.each(GAMES)('fills a window that never scrolls, in a %s game', async (name) => {
      const table = await openStage(startMain(name, 0));
      const { scrolled, zoom } = await measureTable(table.page);
      expect(zoom).toEqual(expect.any(String));
      expect(scrolled).toEqual([viewport.height, viewport.width]);
      await table.close();
    });

    it.each(GAMES)('stays still through an incoming offer in a %s game', async (name) => {
      const table = await openStage(startMain(name, 1));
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
      const table = await openStage(startRush());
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
        const table = await openStage(startMain(name, 0));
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
      const table = await openStage(startMain('base', 0));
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
        const table = await openStage(startMain(name, 0));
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
      const table = await openStage(setup);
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
        const table = await openStage(opening);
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
      const table = await openStage(opening);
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
      const table = await openStage(opening);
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
      const table = await openStage(startMain('cities', 0));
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
      const table = await openStage(startMain('cities', 0));
      const count = await table.page.locator(SPOTS).count();
      expect(count).toBeGreaterThan(0);
      const choices = await measureEveryChoice(table.page);
      expect(choices).toHaveLength(count);
      for (const { board, box, isClosed } of choices) {
        expect(box.left).toBeGreaterThanOrEqual(board.left);
        expect(box.top).toBeGreaterThanOrEqual(board.top);
        expect(box.right).toBeLessThanOrEqual(board.right);
        expect(box.bottom).toBeLessThanOrEqual(board.bottom);
        expect(isClosed).toBe(true);
      }
      await table.close();
    });
  });
}
