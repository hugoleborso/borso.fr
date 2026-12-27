import type { GameState } from '@domain/game-state.types';
import {
  BOARD_FIXTURE_NAMES,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  dealTo,
  HAND,
  measureSeats,
  offer,
  openBuild,
  waitUntilStill,
  startMain,
  startRush,
  type ViewportSize,
} from './browser-table.test-utils';
import { enrich, startCities } from './rich-table.test-utils';
import { useStage } from './table-stage.test-utils';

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
const WIDE_TABLE_WIDTH = 1024;
const MOST_OFF_CENTRE = 1;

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

interface Difference {
  readonly most: number;
  readonly patch: number;
  readonly at: string;
}

async function measureDifference(page: Page, one: string, other: string): Promise<Difference> {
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
          return pen.getImageData(0, 0, image.width, image.height);
        }),
      );
      if (first === undefined || second === undefined) throw new Error('nothing to compare');
      const { width, height } = first;
      const changes = Array.from({ length: width * height }, (_, pixel) =>
        Math.max(
          ...[0, 1, 2].map((channel) =>
            Math.abs(
              (first.data[pixel * 4 + channel] ?? 0) - (second.data[pixel * 4 + channel] ?? 0),
            ),
          ),
        ),
      );
      const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
      const patches = changes.map((change, pixel) =>
        change === 0 ? 0 : Math.min(...around.map((step) => changes[pixel + step] ?? 0)),
      );
      const most = changes.reduce((worst, change) => Math.max(worst, change), 0);
      const patch = patches.reduce((worst, change) => Math.max(worst, change), 0);
      const pixel = patches.indexOf(patch);
      return { most, patch, at: `${pixel % width}, ${Math.floor(pixel / width)}` };
    },
    [one, other],
  );
}

// @FollowsBlueprint test-exhaustive-domain
export function describeTableContentOn(viewport: ViewportSize): void {
  describe(`what the table holds on a window of ${viewport.width} px`, () => {
    const openStage = useStage(viewport);

    it.each(KINDS)('keeps every count and price inside its tile in a %s game', async (kind) => {
      const table = await openStage(holdEveryAward(startKind(kind)));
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
        const table = await openStage(opening);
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
            const { points, cards } = measured.layout;
            const isInColumn = viewport.width >= WIDE_TABLE_WIDTH;
            expect(isInColumn ? points[1] : cards[1]).toBe(cards[1]);
            expect(isInColumn ? measured.pointsOffCentre : 0).toBeLessThanOrEqual(MOST_OFF_CENTRE);
          }
        }
        expect(heights.size).toBe(1);
        await table.close();
      },
    );

    it.each(['base', 'cities'] as const)(
      'keeps a whole %s throw inside the board',
      async (name) => {
        const opening = startMain(name, 0);
        const table = await openStage(opening, 'no-preference');
        const revision = opening.revision + 1;
        const eventDie = name === 'cities' ? 'trade' : null;
        const roll = { dice: [4, 5], eventDie, revision, roller: 0 } as const;
        await table.show({ ...opening, revision, diceHistory: [...opening.diceHistory, roll] });
        const { moving, least } = await measureThrow(table.page);
        expect(moving).toBeGreaterThan(0);
        expect(least).toBeGreaterThanOrEqual(0);
        await table.close();
      },
    );

    it.each([
      { name: 'a turn', start: () => startMain('base', 1), tray: '[data-testid=trade-tray]' },
      { name: 'a rush', start: startRush, tray: '[data-testid=rush-offer]' },
    ])('leaves the resting dice whole beside the offer of $name', async ({ start, tray }) => {
      const table = await openStage(start());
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
      const table = await openStage({ ...alone, buildings: [] });
      const disc = '[data-merchant]';
      const { width = 0 } = (await table.page.locator(disc).boundingBox()) ?? {};
      const clear = await shootInside(table.page, disc, width / 4);
      for (const first of [0, 1] as const) {
        const revision = table.read().revision + 1;
        await table.show({ ...crowdTheBlocker(opening, first), revision });
        expect(await table.page.locator('[data-figure=walled-city]').count()).toBe(3);
        const crowded = await shootInside(table.page, disc, width / 4);
        const { most } = await measureDifference(table.page, clear, crowded);
        expect(most).toBeLessThanOrEqual(REDRAWN_DIFFERENCE);
      }
      await table.close();
    });

    it('keeps the light of the own turn off the board, « Construire » and the counts', async () => {
      const table = await openStage(startKind('sea-and-cities'));
      const parts = [
        { part: 'button[data-seat="0"]', inset: ON_THE_RING },
        { part: '[data-board]', inset: INSIDE_THE_ROUND_CORNER },
        { part: '[data-testid=build-button]', inset: INSIDE_THE_ROUND_CORNER },
        { part: '[data-testid=hand] [data-count-badge]', inset: INSIDE_THE_ROUND_CORNER },
      ];
      const before: string[] = [];
      for (const { part, inset } of parts) before.push(await shootInside(table.page, part, inset));
      await table.page.addStyleTag({ content: UNLIT });
      const lit: string[] = [];
      for (const [index, { part, inset }] of parts.entries()) {
        const unlit = await shootInside(table.page, part, inset);
        const { patch, at } = await measureDifference(table.page, before[index] ?? '', unlit);
        if (patch > UNSEEN_DIFFERENCE) lit.push(`${part} by ${patch} at ${at}`);
      }
      expect(lit).toEqual([expect.stringContaining('button[data-seat="0"]')]);
      await table.close();
    });
  });
}
