import type { GameState } from '@domain/game-state.types';
import type { SeatCount, SeatIndex } from '@domain/game-settings.types';
import type { BlockerKind } from '@domain/sea/sea.types';
import {
  BOARD_FIXTURE_NAMES,
  driveFixtureGame,
  makeFixtureSettings,
} from '@site/components/organisms/board-fixtures.core';
import type { Browser, Page } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  dealTo,
  HAND,
  offer,
  openTable,
  startMain,
  startRush,
  startSite,
  TABLE_COLOURS,
  launchWithoutLiveSea,
} from './browser-table.test-utils';

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 375, height: 667 },
];
const WIDE_TABLE_WIDTH = 1024;
const WIDE_ICON_SIZE = 32;
const KINDS = [...BOARD_FIXTURE_NAMES, 'sea-and-cities'] as const;
const THROW = { length: 1700, step: 50 } as const;
const UNLIT = '[data-own-tile]{box-shadow:none!important}[data-testid=hand]{filter:none!important}';
const CHOSEN_TILE =
  '[data-tile-mark=chosen] > g > polygon:last-child, [data-tile-mark=chosen] > polygon:nth-of-type(2)';
const CORNER_ROUNDING = 2;
const INSIDE_THE_ROUND_CORNER = 5;
const UNSEEN_DIFFERENCE = 1;
const REDRAWN_DIFFERENCE = 5;
const TURN_MARK_RING = 1;
const PANEL_MARGIN = 1;
const AWARD_COUNTS = [0, 1, 2, 3] as const;

const stage: { site: { server: ViteDevServer; address: string } | null; browser: Browser | null } =
  { site: null, browser: null };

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

function giveAwards(
  state: GameState,
  holder: SeatIndex,
  count: number,
  turn: SeatIndex,
): GameState {
  const { cities } = state;
  if (cities === null) throw new Error('no cities in this game');
  return {
    ...state,
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    awards: {
      ...state.awards,
      longestRoad: count > 0 ? holder : null,
      largestArmy: count > 1 ? holder : null,
    },
    cities: { ...cities, merchant: count > 2 ? { seat: holder, tile: 0 } : null },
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

async function openStage(
  state: GameState,
  viewport: { width: number; height: number },
  motion: 'reduce' | 'no-preference' = 'reduce',
) {
  if (stage.browser === null || stage.site === null) throw new Error('nothing is started');
  const { address } = stage.site;
  return await openTable(stage.browser, address, state, viewport, TABLE_COLOURS, motion);
}

async function listSpills(page: Page): Promise<string[]> {
  return await page.evaluate(() => {
    const tiles = document.querySelectorAll(
      '[data-testid=bottom-row] [data-planning], [data-own-tile]',
    );
    return [...tiles].flatMap((tile) => {
      const box = tile.getBoundingClientRect();
      const parts = [
        ...tile.querySelectorAll(
          '[data-left], [data-price], svg:not(svg svg, [data-price] svg, [data-turn-mark] svg)',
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

async function measurePanels(page: Page) {
  return await page.evaluate(
    ({ ring, margin }) => {
      const panels = [...document.querySelectorAll('button[data-seat]')];
      return panels.map((panel) => {
        const frame = panel.getBoundingClientRect();
        const [header, row] = panel.children;
        const parts = [
          ...(header?.children ?? []),
          ...[row?.firstElementChild, row?.lastElementChild].filter(
            (part) => part instanceof Element,
          ),
          ...panel.querySelectorAll('[data-turn-mark], [data-award]'),
        ].map((part) => {
          const { left, right, top, bottom } = part.getBoundingClientRect();
          const bleed = part.matches('[data-turn-mark]') ? ring : 0;
          const name = part.outerHTML.slice(0, 60);
          return {
            name,
            isMark: part.matches('[data-turn-mark], [data-award]'),
            left: left - bleed,
            right: right + bleed,
            top: top - bleed,
            bottom: bottom + bleed,
          };
        });
        const spilled = parts.filter(
          ({ left, right, top, bottom }) =>
            left < frame.left || right > frame.right || top < frame.top || bottom > frame.bottom,
        );
        const line = row?.getBoundingClientRect() ?? frame;
        const crowded = parts.filter(
          ({ isMark, top, bottom }) =>
            isMark && (top < line.top + margin || bottom > line.bottom - margin),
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
            .map((other) => `${one.name} / ${other.name}`),
        );
        return {
          seat: Number(panel.getAttribute('data-seat')),
          size: [frame.x, frame.y, frame.width, frame.height],
          cards: Number(row?.lastElementChild?.textContent),
          awards: panel.querySelectorAll('[data-award]').length,
          marks: panel.querySelectorAll('[data-turn-mark]').length,
          faults: [...[...spilled, ...crowded].map(({ name }) => name), ...overlaps],
        };
      });
    },
    { ring: TURN_MARK_RING, margin: PANEL_MARGIN },
  );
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

async function waitUntilStill(page: Page): Promise<void> {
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

describe.each(VIEWPORTS)('what the table holds on a window of $width px', (viewport) => {
  beforeAll(async () => {
    stage.site = await startSite();
    stage.browser = await launchWithoutLiveSea();
  });

  afterAll(async () => {
    await stage.browser?.close();
    await stage.site?.server.close();
  });

  it.each(KINDS)('keeps every count and price inside its tile in a %s game', async (kind) => {
    const table = await openStage(holdEveryAward(startKind(kind)), viewport);
    expect(await listSpills(table.page)).toEqual([]);
    const builds = table.page.locator('[data-planning] > span:first-child svg');
    const widths = await builds.evaluateAll((all) =>
      all.map((build) => build.getBoundingClientRect().width),
    );
    const least = viewport.width >= WIDE_TABLE_WIDTH ? WIDE_ICON_SIZE : 0;
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(least);
    await table.close();
  });

  it.each([4, 5, 6] as const)(
    'keeps the coin, the turn, the awards and the cards of each panel apart, with %s seats',
    async (seatCount) => {
      const opening = startCities(seatCount);
      const table = await openStage(opening, viewport);
      const sizes = new Set<string>();
      for (const holder of [1, 2] as const) {
        for (const count of AWARD_COUNTS) {
          const revision = table.read().revision + 1;
          await table.show({ ...giveAwards(opening, holder, count, 1), revision });
          const panels = await measurePanels(table.page);
          sizes.add(JSON.stringify(panels.map(({ size }) => size)));
          expect(panels).toHaveLength(seatCount - 1);
          expect(panels.flatMap(({ faults }) => faults)).toEqual([]);
          expect(Math.min(...panels.map(({ cards }) => cards))).toBeGreaterThanOrEqual(10);
          expect(panels.find(({ seat }) => seat === holder)?.awards).toBe(count);
          expect(panels.filter(({ marks }) => marks > 0).map(({ seat }) => seat)).toEqual([1]);
        }
      }
      expect(sizes.size).toBe(1);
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
  ])('leaves no part of a resting die beside the offer of $name', async ({ start, tray }) => {
    const table = await openStage(start(), viewport);
    await table.play(1, offer(1));
    await table.page.locator(tray).waitFor();
    const uncovered = await table.page.evaluate(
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
          return corners.filter(([x, y]) => !cover.contains(document.elementFromPoint(x, y)));
        });
      },
      { selector: tray, rounding: CORNER_ROUNDING },
    );
    const isWide = viewport.width >= WIDE_TABLE_WIDTH;
    expect(uncovered.length > 0).toBe(isWide);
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

  it('keeps the light of the own turn off the board, the tiles and the counts', async () => {
    const table = await openStage(startKind('sea-and-cities'), viewport);
    const parts = [
      '[data-own-tile]',
      '[data-board]',
      '[data-planning]',
      '[data-testid=hand] [data-count-badge]',
    ];
    const before: string[] = [];
    for (const part of parts)
      before.push(await shootInside(table.page, part, INSIDE_THE_ROUND_CORNER));
    await table.page.addStyleTag({ content: UNLIT });
    const differences: number[] = [];
    for (const [index, part] of parts.entries()) {
      const unlit = await shootInside(table.page, part, INSIDE_THE_ROUND_CORNER);
      differences.push(await measureDifference(table.page, before[index] ?? '', unlit));
    }
    const [ownTile = 0, ...others] = differences;
    expect(ownTile).toBeGreaterThan(UNSEEN_DIFFERENCE);
    expect(Math.max(...others)).toBeLessThanOrEqual(UNSEEN_DIFFERENCE);
    await table.close();
  });

  it.each([
    { name: 'base', blockers: ['blocker'] },
    { name: 'large', blockers: ['blocker'] },
    { name: 'base-sea', blockers: ['blocker', 'pirate'] },
    { name: 'large-sea', blockers: ['blocker', 'pirate'] },
  ] as const)(
    'asks for the move of the robber or the pirate beside its tile, in a $name game',
    async ({ name, blockers }) => {
      const owed: readonly BlockerKind[] = blockers;
      const pending = [{ kind: 'move-blocker', seat: 0, blockers: owed }] as const;
      const opening = startMain(name, 0);
      const table = await openStage({ ...opening, phase: 'awaiting-decisions', pending }, viewport);
      const spots = table.page.locator('[data-board] g[role=button]');
      const bubble = table.page.locator('[data-testid=board-choice]');
      const count = await spots.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        await spots.nth(index).press('Enter');
        const [board, tile, box] = await Promise.all([
          table.page.locator('[data-board]').boundingBox(),
          table.page.locator(CHOSEN_TILE).last().boundingBox(),
          bubble.boundingBox(),
        ]);
        if (board === null || tile === null || box === null) throw new Error('nothing to measure');
        expect(box.x).toBeGreaterThanOrEqual(board.x);
        expect(box.y).toBeGreaterThanOrEqual(board.y);
        expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width);
        expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height);
        const isApart =
          box.x >= tile.x + tile.width ||
          box.x + box.width <= tile.x ||
          box.y >= tile.y + tile.height ||
          box.y + box.height <= tile.y;
        expect(isApart).toBe(true);
        await table.page.keyboard.press('Escape');
        await bubble.waitFor({ state: 'detached' });
      }
      expect(table.sent).toEqual([]);
      await spots.last().press('Enter');
      await table.page.keyboard.press('Tab');
      await table.page.keyboard.press('Enter');
      await expect.poll(() => table.sent.length).toBe(1);
      expect(table.sent[0]?.type).toBe('move-blocker');
      await table.close();
    },
  );
});
