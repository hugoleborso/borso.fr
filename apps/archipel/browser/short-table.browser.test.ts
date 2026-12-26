import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  launchWithoutLiveSea,
  measureSeats,
  openTable,
  startSite,
  waitUntilStill,
} from './browser-table.test-utils';
import { measureFit } from './short-phone.test-utils';
import {
  measureActionGap,
  startAwardsOfSix,
  startCounteredOffer,
  startCrossedRush,
  startLongestCounters,
  startSpyOfSix,
  TABLE_SHEETS,
} from './short-table.test-utils';

const PHONE_IN_SAFARI = { width: 375, height: 540 };
const WIDER_PHONE_IN_SAFARI = { width: 390, height: 650 };
const PHONE = { width: 375, height: 667 };
const SMALLEST_TEXT = 11;
const SMALLEST_TAP = 44;

const stage: { site: { server: ViteDevServer; address: string } | null; browser: Browser | null } =
  { site: null, browser: null };

function requireStage(): { address: string; browser: Browser } {
  if (stage.browser === null || stage.site === null) throw new Error('nothing is started');
  return { address: stage.site.address, browser: stage.browser };
}

beforeAll(async () => {
  stage.site = await startSite();
  stage.browser = await launchWithoutLiveSea();
});

afterAll(async () => {
  await stage.browser?.close();
  await stage.site?.server.close();
});

// @FollowsBlueprint test-exhaustive-domain
describe('a table of six on the smallest phone in Safari', () => {
  it.each([
    { game: 'a classic table of six', start: () => startCounteredOffer('base', 6) },
    { game: 'a cities table of five', start: () => startCounteredOffer('cities', 5) },
    { game: 'a cities table of six', start: () => startCounteredOffer('cities', 6) },
    { game: 'a clocked cities table of six at its longest counters', start: startLongestCounters },
    { game: 'a rush of six with an offer received', start: () => startCrossedRush('base') },
    {
      game: 'a cities rush of six with an offer received',
      start: () => startCrossedRush('cities'),
    },
  ])('covers no button with an own offer and its answers, in $game', async ({ start }) => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, start(), PHONE);
    await table.page.locator('[data-answer]').first().waitFor();
    for (const window of [PHONE, WIDER_PHONE_IN_SAFARI, PHONE_IN_SAFARI]) {
      await table.page.setViewportSize(window);
      expect(await measureActionGap(table.page)).toBeGreaterThanOrEqual(0);
      const { controls, unreachable, smallestText } = await measureFit(table.page);
      expect(unreachable).toEqual([]);
      expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
      const answers = Object.entries(controls).filter(([name]) => name.startsWith('Conclure'));
      expect(answers.length).toBeGreaterThanOrEqual(4);
      expect(Math.min(...answers.flatMap(([, size]) => size))).toBeGreaterThanOrEqual(SMALLEST_TAP);
    }
    await table.close();
  });

  it.each([2, 4] as const)(
    'keeps every seat readable on one row while seat %i plays',
    async (turn) => {
      const { address, browser } = requireStage();
      const table = await openTable(browser, address, startAwardsOfSix(turn), PHONE_IN_SAFARI);
      const seats = await measureSeats(table.page);
      expect(seats).toHaveLength(6);
      expect(new Set(seats.map(({ top }) => top)).size).toBe(1);
      expect(Math.min(...seats.map(({ height }) => height))).toBeGreaterThanOrEqual(SMALLEST_TAP);
      for (const seat of seats) expect(seat).toMatchObject({ isInside: true, faults: [] });
      expect(await table.page.getByRole('button', { name: /route la plus longue/i }).count()).toBe(
        1,
      );
      const { smallestText } = await measureFit(table.page);
      expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
      await table.close();
    },
  );

  it.each(TABLE_SHEETS)('holds $name in a sheet without scrolling', async ({ start, open }) => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, start(), PHONE_IN_SAFARI);
    await open?.(table.page);
    await table.page.getByRole('dialog').waitFor();
    await waitUntilStill(table.page);
    const { scrolling, unreachable, smallestText } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    await table.close();
  });

  it('holds the sheet of five progress cards and five players without scrolling', async () => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, startSpyOfSix(), PHONE_IN_SAFARI);
    await table.page.getByRole('button', { name: /^Cartes progrès/ }).click();
    await table.page.getByRole('button', { name: 'Espion' }).click();
    const { scrolling, unreachable } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    await table.close();
  });
});
