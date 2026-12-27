import { describe, expect, it } from 'vitest';
import {
  dealTo,
  HAND,
  measureSeats,
  offer,
  openBuild,
  openTable,
  startMain,
  waitUntilStill,
} from './browser-table.test-utils';
import { launchStage } from './table-stage.test-utils';
import { measureFit } from './short-phone.test-utils';
import {
  findWidestStep,
  listCoveredBySideOf,
  listRaisedPanels,
  measureActionGap,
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
const NARROW_PHONE = { width: 320, height: 568 };
const SIDEWAYS_PHONE = { width: 667, height: 375 };
const LARGEST_SEAM = 4;
const LEAST_ICON_ROOM = 4;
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
      await waitUntilStill(table.page);
      expect(await measureActionGap(table.page)).toBeGreaterThanOrEqual(0);
      const answers = await measureAnswers(table.page);
      expect(findWidestStep(answers)).toBeLessThanOrEqual(LARGEST_STEP);
      for (const answer of answers) {
        expect(answer).toMatchObject({ isShaved: false, isCut: false });
        expect(answer.lines).toBeLessThanOrEqual(2);
        expect(answer.roomOverIcon).toBeGreaterThanOrEqual(LEAST_ICON_ROOM);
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
      expect(new Set(seats.map(({ top }) => top)).size).toBe(1);
      expect(Math.min(...seats.map(({ height }) => height))).toBeGreaterThanOrEqual(SMALLEST_TAP);
      for (const seat of seats) expect(seat).toMatchObject({ isInside: true, faults: [] });
      expect(await table.page.getByRole('button', { name: /route la plus longue/i }).count()).toBe(
        1,
      );
      const { smallestText } = await measureFit(table.page);
      expect(smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
      await table.page.setViewportSize(NARROW_PHONE);
      await waitUntilStill(table.page);
      const narrow = await measureSeats(table.page);
      expect(narrow.filter(({ hasStatus }) => hasStatus)).toHaveLength(5);
      for (const seat of narrow) expect(seat.faults).toEqual([]);
      await table.close();
    },
  );

  it.each([PHONE, WIDER_PHONE_IN_SAFARI, NARROW_PHONE, SIDEWAYS_PHONE])(
    'keeps the state of each of four players off their cards at $width px',
    async (window) => {
      const { address, browser } = requireStage();
      for (const hand of [HAND, { wood: 2 }]) {
        const table = await openTable(browser, address, dealTo(startMain('base', 0), hand), window);
        await table.play(0, offer(0));
        const seats = await measureSeats(table.page);
        expect(seats.filter(({ hasStatus }) => hasStatus)).toHaveLength(3);
        for (const seat of seats) expect(seat.faults).toEqual([]);
        await table.close();
      }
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
    await waitUntilStill(table.page);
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
    await waitUntilStill(table.page);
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
    await waitUntilStill(table.page);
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
    await waitUntilStill(table.page);
    expect(await listCoveredBySideOf(table.page)).toEqual([]);
    const { scrolling, unreachable } = await measureFit(table.page);
    expect(scrolling).toEqual([]);
    expect(unreachable).toEqual([]);
    await table.close();
  });
});
