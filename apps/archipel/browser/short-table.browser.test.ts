import { describe, expect, it } from 'vitest';
import { measureSeats, openBuild, openTable, waitUntilApart } from './browser-table.test-utils';
import { launchStage } from './table-stage.test-utils';
import { measureFit } from './short-phone.test-utils';
import {
  findWidestStep,
  listRaisedPanels,
  measureAnswers,
  measureVeilSeam,
  startAwardsOfSix,
  startCounteredOffer,
  startCrossedRush,
  startDimmed,
  startLongestCounters,
  startSeaAndCitiesOfFour,
  startSeaAndCitiesOfSix,
  startSpyOfSix,
  TABLE_SHEETS,
} from './short-table.test-utils';

const PHONE_IN_SAFARI = { width: 375, height: 540 };
const WIDER_PHONE_IN_SAFARI = { width: 390, height: 650 };
const SIDEWAYS_PHONE = { width: 667, height: 375 };
const LARGEST_SEAM = 4;
const LARGEST_STEP = 0.5;
const COMPUTER = { width: 1280, height: 720 };
const TALLER_COMPUTER = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 667 };
const SMALLEST_TEXT = 11;
const SMALLEST_TAP = 44;

const requireStage = launchStage();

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
      await waitUntilApart(table.page);
      const answers = await measureAnswers(table.page);
      expect(findWidestStep(answers)).toBeLessThanOrEqual(LARGEST_STEP);
      for (const answer of answers) {
        expect(answer.lines).toBeLessThanOrEqual(2);
      }
      const { controls, unreachable, smallestText } = await measureFit(table.page);
      expect(unreachable).toEqual([]);
      expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
      const conclusions = Object.entries(controls).filter(([name]) => name.startsWith('Conclure'));
      expect(conclusions.length).toBeGreaterThanOrEqual(4);
      expect(Math.min(...conclusions.flatMap(([, size]) => size))).toBeGreaterThanOrEqual(
        SMALLEST_TAP,
      );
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
      expect(Math.min(...seats.map(({ height }) => height))).toBeGreaterThanOrEqual(SMALLEST_TAP);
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
    await waitUntilApart(table.page);
    const { scrolling, unreachable, smallestText } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    expect(await listRaisedPanels(table.page)).toEqual([]);
    expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
    await table.close();
  });

  it('holds the sheet of five progress cards and five players without scrolling', async () => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, startSpyOfSix(), PHONE_IN_SAFARI);
    await table.page.getByRole('button', { name: /^Cartes progrès/ }).click();
    await table.page.getByRole('button', { name: 'Espion' }).click();
    await table.page.getByRole('button', { name: 'Espion', pressed: true }).waitFor();
    await waitUntilApart(table.page);
    const { scrolling, unreachable } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    await table.close();
  });
});

describe('a dimmed sea', () => {
  it('shows no line where the board ends between two pixels', async () => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, startDimmed(), SIDEWAYS_PHONE);
    await waitUntilApart(table.page);
    expect(await measureVeilSeam(table.page)).toBeLessThanOrEqual(LARGEST_SEAM);
    await table.close();
  });
});

describe('a table of sea and cities on a computer', () => {
  it.each([
    { seats: 'four', start: startSeaAndCitiesOfFour, window: COMPUTER },
    { seats: 'six', start: startSeaAndCitiesOfSix, window: TALLER_COMPUTER },
  ])('shrinks the pieces to build before it hides the bank, at $seats', async (game) => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, game.start(), game.window);
    await openBuild(table.page);
    await waitUntilApart(table.page);
    const bank = await table.page.locator('[data-testid=bank]').boundingBox();
    const panel = await table.page.getByRole('dialog').boundingBox();
    const row = await table.page.locator('[data-build]').last().boundingBox();
    if (bank === null || panel === null || row === null) throw new Error('nothing to measure');
    expect(bank.x).toBeLessThan(panel.x + panel.width);
    expect(bank.y + bank.height).toBeLessThanOrEqual(panel.y);
    expect(row.height).toBeGreaterThanOrEqual(SMALLEST_TAP);
    await table.close();
  });
});

describe('a table of six on a computer', () => {
  it('opens the pieces to build under the seats, over no part of one', async () => {
    const { address, browser } = requireStage();
    const table = await openTable(browser, address, startSeaAndCitiesOfSix(), COMPUTER);
    await openBuild(table.page);
    await waitUntilApart(table.page);
    const seat = await table.page.locator('button[data-seat]').last().boundingBox();
    const panel = await table.page.getByRole('dialog').boundingBox();
    if (seat === null || panel === null) throw new Error('nothing to measure');
    expect(seat.y + seat.height).toBeLessThanOrEqual(panel.y);
    const { scrolling, unreachable } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    await table.close();
  });
});
