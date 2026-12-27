import type { GameState } from '@domain/game-state.types';
import type { SeatCount, SeatIndex } from '@domain/game-settings.types';
import { TAKEOVER_BOT_PROFILE } from '@domain/rules/deadline.core';
import { withHand } from '@domain/rules/game-fixture.test-utils';
import { countCards } from '@domain/rules/hand.core';
import {
  BOARD_FIXTURE_NAMES,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  type ChangeSeat,
  dealTo,
  HAND,
  measureSeats,
  offer,
  openBuild,
  openTable,
  takeOver,
  turnToRush,
  waitUntilStill,
  startMain,
  startRush,
  TABLE_COLOURS,
  TABLE_WINDOWS,
  launchStage,
} from './browser-table.test-utils';
import { LONG_NAMED_SEAT } from './narrow-parts.test-utils';

const LEAST_ICON_SIZE = 32;
const KINDS = [...BOARD_FIXTURE_NAMES, 'sea-and-cities'] as const;
const THROW = { length: 1700, step: 50 } as const;
const UNLIT =
  'button[data-seat]{box-shadow:none!important}[data-testid=hand]{filter:none!important}';
const CORNER_ROUNDING = 2;
const INSIDE_THE_ROUND_CORNER = 5;
const UNSEEN_DIFFERENCE = 1;
const REDRAWN_DIFFERENCE = 5;
const ON_THE_RING = -2;
const TWO_DIGITS = 10;
const CITIES_WORTH_TWO_DIGITS = 5;
const CITIES_WORTH_THE_HIGHEST_TARGET = 10;
const POINTS_OF_A_CITY = 2;
const FORTY_CARDS = { wood: 8, brick: 8, wheat: 8, wool: 8, ore: 8 };
const WIDEST_COUNTS = [
  { cityCount: CITIES_WORTH_THE_HIGHEST_TARGET, hand: FORTY_CARDS },
  { cityCount: 2, hand: FORTY_CARDS },
  { cityCount: 4, hand: { wood: 10, ore: 9 } },
  { cityCount: 2, hand: { wood: 8, ore: 4 } },
  { cityCount: 4, hand: { wood: 9 } },
  { cityCount: CITIES_WORTH_THE_HIGHEST_TARGET, hand: { wood: 8 } },
];
const MIXED_COUNTS: readonly (readonly (readonly [points: number, cards: number])[])[] = [
  [
    [4, 3],
    [10, 9],
    [7, 5],
    [11, 12],
    [6, 7],
    [9, 12],
  ],
  [
    [4, 3],
    [10, 9],
    [7, 5],
    [6, 12],
    [3, 4],
    [2, 0],
  ],
  [
    [5, 4],
    [7, 5],
    [10, 9],
    [11, 12],
    [20, 45],
    [4, 40],
  ],
  [
    [4, 3],
    [20, 45],
    [7, 5],
    [3, 6],
    [6, 7],
    [2, 2],
  ],
];
const RESOURCES = ['wood', 'brick', 'wheat', 'wool', 'ore'] as const;
const BOT_SEAT = 2;
const HARD_NAMES = [
  { name: 'W'.repeat(24), lines: /^W+\|?W+$/ },
  { name: 'Maximilienne-Alexandrine', lines: /^Maximilienne-\|?Alexandrine$/ },
  { name: '⚽'.repeat(12), lines: /^⚽+\|?⚽+$/ },
  { name: 'Zoé', lines: /^Zoé$/ },
];
const RING = 3;
const MOST_SEATS_BESIDE_THEIR_COUNTS = 4;
const LEAST_CLEAN_GAP = 1;
const LEAST_ROOM_UNDER_STATUS = 1;
const PHONES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 667, height: 375 },
];

type SeatCounts = (typeof MIXED_COUNTS)[number];

const requireStage = launchStage();

function startKind(kind: (typeof KINDS)[number]): GameState {
  if (kind !== 'sea-and-cities') return startMain(kind, 0);
  const expansions = ['sea', 'cities'] as const;
  const settings = { ...makeFixtureSettings('cities'), expansions, mapSeed: 'sea-and-cities' };
  const turn = { seat: 0, number: 40, hasRolled: true, buildWindow: null } as const;
  const midgame = driveFixtureGame(settings, 'midgame');
  return dealTo({ ...midgame, phase: 'main', pending: [], turn }, HAND);
}

function holdEveryAward(state: GameState): GameState {
  const { cities } = state;
  const merchant = { seat: 0, tile: 0 } as const;
  return {
    ...state,
    awards: { ...state.awards, longestRoad: 0, largestArmy: 0 },
    cities: cities === null ? null : { ...cities, merchant },
  };
}

function startCities(seatCount: SeatCount): GameState {
  const midgame = driveFixtureGame({ ...makeFixtureSettings('cities'), seatCount }, 'midgame');
  return dealTo({ ...midgame, phase: 'main', pending: [] }, HAND);
}

function enrich(state: GameState, turn: SeatIndex, cityCount = CITIES_WORTH_TWO_DIGITS): GameState {
  const vertices = state.board.vertices.slice(0, state.seats.length * cityCount);
  return {
    ...state,
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    buildings: vertices.map(({ id }, index) => ({
      vertex: id,
      seat: index % state.seats.length,
      kind: 'city' as const,
    })),
  };
}

function crowdTheBlocker(state: GameState, first: 0 | 1): GameState {
  const { cities, blocker } = state;
  if (cities === null) throw new Error('no cities in this game');
  const corners = state.board.vertices.filter(({ tiles }) => tiles.includes(blocker));
  const [start] = corners;
  const beside = new Set(start?.neighbours);
  const next = corners.filter(({ id }) => beside.has(id));
  const apart = new Set([start?.id, ...next.flatMap(({ neighbours }) => neighbours)]);
  const cityVertices = corners
    .filter(({ id }) => apart.has(id) === (first === 0))
    .map(({ id }) => id);
  return {
    ...state,
    roads: [],
    buildings: cityVertices.map((vertex) => ({ vertex, seat: 0, kind: 'city' as const })),
    cities: { ...cities, cityWalls: cityVertices, merchant: { seat: 2, tile: blocker } },
  };
}

function startMixed(seatCount: SeatCount, counts: SeatCounts, turn: SeatIndex): GameState {
  const midgame = driveFixtureGame({ ...makeFixtureSettings('base'), seatCount }, 'midgame');
  const buildings = midgame.seats.flatMap(({ seat }) => {
    const [points = 0] = counts[seat] ?? [];
    const cityCount = Math.floor(points / POINTS_OF_A_CITY);
    return midgame.board.vertices
      .filter(({ id }) => id % seatCount === seat)
      .slice(0, cityCount + (points % POINTS_OF_A_CITY))
      .map(({ id }, index) => ({
        vertex: id,
        seat,
        kind: index < cityCount ? ('city' as const) : ('settlement' as const),
      }));
  });
  const dealt = midgame.seats.reduce((state, { seat }) => {
    const [, cards = 0] = counts[seat] ?? [];
    const share = Math.ceil(cards / RESOURCES.length);
    const hand = RESOURCES.map((resource, index) => {
      const left = Math.max(0, cards - share * index);
      return [resource, Math.min(share, left)] as const;
    });
    return withHand(state, seat, Object.fromEntries(hand));
  }, midgame);
  return {
    ...dealt,
    buildings,
    phase: 'main',
    pending: [],
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    awards: { ...midgame.awards, longestRoad: null, largestArmy: null },
    seats: takeOver(dealt, (seat) => seat !== 0 && seat !== BOT_SEAT),
  };
}

const seatBot: ChangeSeat = (seat) =>
  seat === BOT_SEAT ? { kind: 'bot', bot: TAKEOVER_BOT_PROFILE } : {};

async function openStage(
  state: GameState,
  viewport: { width: number; height: number },
  motion: 'reduce' | 'no-preference' = 'reduce',
  changeSeat?: ChangeSeat,
) {
  const { address, browser } = requireStage();
  return await openTable(browser, address, state, viewport, TABLE_COLOURS, motion, changeSeat);
}

async function listSpills(page: Page): Promise<string[]> {
  return await page.evaluate(() => {
    const tiles = document.querySelectorAll('[data-build], button[data-seat]');
    return [...tiles].flatMap((tile) => {
      const box = tile.getBoundingClientRect();
      const parts = [
        ...tile.querySelectorAll(
          '[data-left], [data-price], [data-points], [data-hand-count], [data-seat-name], svg:not(svg svg, [data-price] svg, [data-seat-status] svg)',
        ),
      ];
      const spilled = parts.filter((part) => {
        const { left, right, top, bottom } = part.getBoundingClientRect();
        const isInside =
          left >= box.left && right <= box.right && top >= box.top && bottom <= box.bottom;
        return !isInside || bottom > innerHeight;
      });
      return spilled.map((part) => `${tile.ariaLabel ?? ''}: ${part.outerHTML.slice(0, 80)}`);
    });
  });
}

async function measureThrow(page: Page) {
  return await page.evaluate(({ length, step }) => {
    const thrown = document.querySelector('[data-tumbling-dice]');
    const board = document.querySelector('[data-board]')?.getBoundingClientRect();
    if (thrown === null || board === undefined) throw new Error('no die is thrown');
    const animations = thrown.getAnimations({ subtree: true });
    for (const animation of animations) animation.pause();
    const rooms: number[] = [];
    for (let time = 0; time <= length; time += step) {
      for (const animation of animations) animation.currentTime = time;
      for (const face of thrown.querySelectorAll('.backface-hidden')) {
        const { left, right, top, bottom } = face.getBoundingClientRect();
        rooms.push(left - board.left, board.right - right, top - board.top, board.bottom - bottom);
      }
    }
    return { moving: animations.length, least: Math.min(...rooms) };
  }, THROW);
}

async function shootInside(page: Page, selector: string, inset: number): Promise<string> {
  await waitUntilStill(page);
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) throw new Error(`nothing to shoot at ${selector}`);
  const clip = {
    x: Math.ceil(box.x + inset),
    y: Math.ceil(box.y + inset),
    width: Math.floor(box.width - inset * 2) - 1,
    height: Math.floor(box.height - inset * 2) - 1,
  };
  return (await page.screenshot({ clip })).toString('base64');
}

async function measureDifference(page: Page, one: string, other: string): Promise<number> {
  return await page.evaluate(
    async (shots) => {
      const [first, second] = await Promise.all(
        shots.map(async (shot) => {
          const image = new Image();
          image.src = `data:image/png;base64,${shot}`;
          await image.decode();
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
          if (pen === null) throw new Error('no canvas');
          pen.drawImage(image, 0, 0);
          return pen.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      if (first === undefined || second === undefined) throw new Error('nothing to compare');
      return first.reduce(
        (most, channel, index) => Math.max(most, Math.abs(channel - (second[index] ?? 0))),
        0,
      );
    },
    [one, other],
  );
}

describe.each(TABLE_WINDOWS)('what the table holds on a window of $width px', (viewport) => {
  it.each(KINDS)('keeps every count and price inside its tile in a %s game', async (kind) => {
    const table = await openStage(holdEveryAward(startKind(kind)), viewport);
    expect(await listSpills(table.page)).toEqual([]);
    await openBuild(table.page);
    await waitUntilStill(table.page);
    expect(await listSpills(table.page)).toEqual([]);
    const builds = table.page.locator('[data-build] > span:first-child svg');
    const widths = await builds.evaluateAll((all) =>
      all.map((build) => build.getBoundingClientRect().width),
    );
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(LEAST_ICON_SIZE);
    await table.close();
  });

  it.each([4, 5, 6] as const)(
    'keeps the face, the name and two-digit counts of each seat apart and whole, whoever plays, with %s seats',
    async (seatCount) => {
      const opening = startCities(seatCount);
      const table = await openStage(opening, viewport);
      const heights = new Set<number>();
      for (const { seat } of opening.seats) {
        const revision = table.read().revision + 1;
        await table.show({ ...enrich(opening, seat), revision });
        await waitUntilStill(table.page);
        const seats = await measureSeats(table.page);
        expect(seats).toHaveLength(seatCount);
        expect(seats.filter(({ isOpen }) => isOpen).map((open) => open.seat)).toEqual([seat]);
        for (const measured of seats) {
          heights.add(measured.height);
          expect(measured).toMatchObject({ isInside: true, faults: [] });
          expect(measured.cards).toBeGreaterThanOrEqual(TWO_DIGITS);
          expect(measured.points).toBeGreaterThanOrEqual(TWO_DIGITS);
        }
      }
      expect(heights.size).toBe(1);
      await table.close();
    },
  );

  it.each(['base', 'cities'] as const)('keeps a whole %s throw inside the board', async (name) => {
    const opening = startMain(name, 0);
    const table = await openStage(opening, viewport, 'no-preference');
    const revision = opening.revision + 1;
    const eventDie = name === 'cities' ? 'trade' : null;
    const roll = { dice: [4, 5], eventDie, revision, roller: 0 } as const;
    await table.show({ ...opening, revision, diceHistory: [...opening.diceHistory, roll] });
    const { moving, least } = await measureThrow(table.page);
    expect(moving).toBeGreaterThan(0);
    expect(least).toBeGreaterThanOrEqual(0);
    await table.close();
  });

  it.each([
    { name: 'a turn', start: () => startMain('base', 1), tray: '[data-testid=trade-tray]' },
    { name: 'a rush', start: startRush, tray: '[data-testid=rush-offer]' },
  ])('leaves the resting dice whole beside the offer of $name', async ({ start, tray }) => {
    const table = await openStage(start(), viewport);
    await table.play(1, offer(1));
    await table.page.locator(tray).waitFor();
    const covered = await table.page.evaluate(
      ({ selector, rounding }) => {
        const cover = document.querySelector(selector);
        const resting = [...document.querySelectorAll('[data-dice] > span')];
        if (cover === null || resting.length === 0) throw new Error('nothing to measure');
        return resting.flatMap((die) => {
          const { left, right, top, bottom } = die.getBoundingClientRect();
          const corners = [
            [left + rounding, top + rounding],
            [right - rounding, top + rounding],
            [left + rounding, bottom - rounding],
            [right - rounding, bottom - rounding],
          ] as const;
          return corners.filter(([x, y]) => cover.contains(document.elementFromPoint(x, y)));
        });
      },
      { selector: tray, rounding: CORNER_ROUNDING },
    );
    expect(covered).toEqual([]);
    await table.close();
  });

  it('keeps the merchant whole with a walled city on any corner and the robber on the token', async () => {
    const opening = startMain('cities', 0);
    const alone = crowdTheBlocker(opening, 0);
    const table = await openStage({ ...alone, buildings: [] }, viewport);
    const disc = '[data-merchant]';
    const { width = 0 } = (await table.page.locator(disc).boundingBox()) ?? {};
    const clear = await shootInside(table.page, disc, width / 4);
    for (const first of [0, 1] as const) {
      const revision = table.read().revision + 1;
      await table.show({ ...crowdTheBlocker(opening, first), revision });
      expect(await table.page.locator('[data-figure=walled-city]').count()).toBe(3);
      const crowded = await shootInside(table.page, disc, width / 4);
      expect(await measureDifference(table.page, clear, crowded)).toBeLessThanOrEqual(
        REDRAWN_DIFFERENCE,
      );
    }
    await table.close();
  });

  it('keeps the light of the own turn off the board, « Construire » and the counts', async () => {
    const table = await openStage(startKind('sea-and-cities'), viewport);
    const parts = [
      { part: 'button[data-seat="0"]', inset: ON_THE_RING },
      { part: '[data-board]', inset: INSIDE_THE_ROUND_CORNER },
      { part: '[data-testid=build-button]', inset: INSIDE_THE_ROUND_CORNER },
      { part: '[data-testid=hand] [data-count-badge]', inset: INSIDE_THE_ROUND_CORNER },
    ];
    const before: string[] = [];
    for (const { part, inset } of parts) before.push(await shootInside(table.page, part, inset));
    await table.page.addStyleTag({ content: UNLIT });
    const differences: number[] = [];
    for (const [index, { part, inset }] of parts.entries()) {
      const unlit = await shootInside(table.page, part, inset);
      differences.push(await measureDifference(table.page, before[index] ?? '', unlit));
    }
    const [ownSeat = 0, ...others] = differences;
    expect(ownSeat).toBeGreaterThan(UNSEEN_DIFFERENCE);
    expect(Math.max(...others)).toBeLessThanOrEqual(UNSEEN_DIFFERENCE);
    await table.close();
  });
});

describe.each(PHONES)('the seats on a phone of $width px', (viewport) => {
  it.each(
    ([4, 5, 6] as const).flatMap((seatCount) =>
      (['classic', 'rush'] as const).map((mode) => ({ seatCount, mode })),
    ),
  )(
    'hold the widest counts and the state of $seatCount players of a $mode game apart, inside their rounded corners',
    async ({ seatCount, mode }) => {
      const opening = startCities(seatCount);
      const table = await openStage(opening, viewport);
      for (const { cityCount, hand } of WIDEST_COUNTS) {
        for (const turn of mode === 'rush' ? [0] : [0, LONG_NAMED_SEAT]) {
          const rich = enrich(dealTo(opening, hand), turn, cityCount);
          const seated = { ...rich, seats: takeOver(rich, (seat) => seat !== 0) };
          const state = mode === 'rush' ? turnToRush(seated) : seated;
          await table.show({ ...state, revision: table.read().revision + 1 });
          const seats = await measureSeats(table.page);
          expect(seats).toHaveLength(seatCount);
          expect(seats.filter(({ hasStatus }) => hasStatus)).toHaveLength(seatCount - 1);
          for (const seat of seats) {
            expect(seat).toMatchObject({ isInside: true, faults: [], cards: countCards(hand) });
            expect(seat.points).toBeGreaterThanOrEqual(cityCount * POINTS_OF_A_CITY);
          }
        }
      }
      await table.close();
    },
  );

  it.each([4, 5, 6] as const)(
    'draw %s players as one row, whatever the counts of each, with clean room around the open one',
    async (seatCount) => {
      const opening = startMixed(seatCount, [], 0);
      const table = await openStage(opening, viewport, 'reduce', seatBot);
      for (const counts of MIXED_COUNTS) {
        const turns = opening.seats.map(({ seat }) => startMixed(seatCount, counts, seat));
        for (const state of [turnToRush(startMixed(seatCount, counts, 0)), ...turns]) {
          await table.show({ ...state, revision: table.read().revision + 1 });
          const seats = await measureSeats(table.page);
          const shown = seats.map(({ points, cards }) => [points, cards]);
          expect(shown).toEqual(counts.slice(0, seatCount));
          expect(seats.flatMap(({ faults }) => faults)).toEqual([]);
          const layouts = seats.filter(({ isOpen }) => !isOpen).map(({ layout }) => layout);
          expect(layouts).toEqual(layouts.map(() => layouts[0]));
          const isStacked = state.turn !== null && seatCount <= MOST_SEATS_BESIDE_THEIR_COUNTS;
          const uneven = layouts.filter(
            ({ points, cards }) => !isStacked && points[1] !== cards[1],
          );
          expect(uneven).toEqual([]);
          const gaps = seats.slice(1).map(({ left, isOpen }, index) => {
            const before = seats[index];
            const ring = isOpen || before?.isOpen === true ? RING : 0;
            return left - (before?.right ?? 0) - ring;
          });
          expect(Math.min(...gaps)).toBeGreaterThanOrEqual(LEAST_CLEAN_GAP);
        }
      }
      await table.close();
    },
  );

  it.each(
    ([4, 5, 6] as const).flatMap((seatCount) => HARD_NAMES.map((hard) => ({ seatCount, ...hard }))),
  )(
    'hold the badge of the open one clear of $name, on two lines at most and cut at its hyphen, among $seatCount',
    async ({ seatCount, name, lines }) => {
      const opening = startMixed(seatCount, [], 1);
      const table = await openStage(opening, viewport, 'reduce', () => ({ nickname: name }));
      for (const counts of MIXED_COUNTS) {
        const state = startMixed(seatCount, counts, 1);
        await table.show({ ...state, revision: table.read().revision + 1 });
        const seats = await measureSeats(table.page);
        expect(seats.flatMap(({ faults }) => faults)).toEqual([]);
        const open = seats.find(({ isOpen }) => isOpen);
        const isClear =
          open?.isNameUnder === false || (open?.roomUnderStatus ?? 0) >= LEAST_ROOM_UNDER_STATUS;
        expect(isClear).toBe(true);
        expect(open?.nameLines.join('|')).toMatch(lines);
      }
      await table.close();
    },
  );
});
