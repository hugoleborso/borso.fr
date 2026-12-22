import { createInitialState } from '@domain/rules/initial-state.core';
import {
  EXPANSIONS,
  type Expansion,
  type GameSettings,
  type SeatCount,
} from '@domain/game-settings.types';
import { buildSeatView } from '@domain/views/seat-view.core';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import {
  measureSmallestFont,
  measureTokenRadius,
  SMALLEST_TEXT_PIXELS,
} from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { readTokenLook } from '@site/lib/board/board-token.utils';
import { isOverlapping, measureOverlap, type TagBox } from '@site/lib/board/figure-box.utils';
import { boxCoin, isTagInside, PORT_COIN_RADIUS } from '@site/lib/board/port-tag-placing.core';
import { boxNumbers, boxPortTag } from '@site/lib/board/port-tag-steering.core';
import { describe, expect, it } from 'vitest';
import { driveFixtureGame, makeFixtureSettings } from './board-fixtures.core';
import { boxDrawnPieces } from './board-obstacles.core';
import {
  CONTROL_KEEP_OUT_PIXELS,
  countHiddenNumbers,
  frameOpening,
  measureControlKeepOuts,
  openBoard,
  type OpenedBoard,
} from './board-opening.core';
import { type BoardScene, composeBoardScene } from './board-scene.core';
import type { Viewport } from './board-viewport.core';

const BOUNDS = { left: 0, top: 0, width: 4, height: 2 };
const VIEWPORT = { left: 0, top: 0, width: 400, height: 200 };
const PRECISION = 9;
const ROUNDING = 1e-9;
const SEAT_COUNTS: readonly SeatCount[] = [2, 3, 4, 5, 6];
const GENERATED_SEEDS = ['a', 'b', 'c'];
const MOST_COVERED_SHARE = 0.05;
const LARGE_TABLE = 5;

const FRAMES_READ_IN_THE_APP = {
  small: [
    [359, 412],
    [374, 508],
    [374, 589],
    [359, 483],
    [359, 319],
    [374, 496],
  ],
  smallCities: [
    [359, 336],
    [374, 432],
    [374, 513],
    [359, 447],
    [359, 243],
    [374, 420],
  ],
  large: [
    [359, 352],
    [374, 448],
    [374, 529],
    [359, 483],
    [359, 247],
    [374, 424],
  ],
  largeCities: [
    [359, 276],
    [374, 372],
    [374, 453],
    [359, 447],
    [359, 171],
    [374, 348],
  ],
} as const;

const EXPANSION_SETS: readonly (readonly Expansion[])[] = [[], ['sea'], ['cities'], EXPANSIONS];
const TABLES = EXPANSION_SETS.flatMap((expansions) =>
  SEAT_COUNTS.map((seatCount) => ({
    expansions,
    seatCount,
    name: `${seatCount} seats, ${expansions.join(' and ') || 'no expansion'}`,
  })),
);

function listFrames(settings: Pick<GameSettings, 'expansions' | 'seatCount'>) {
  const isLarge = settings.seatCount >= LARGE_TABLE;
  const hasCities = settings.expansions.includes('cities');
  const large = hasCities ? FRAMES_READ_IN_THE_APP.largeCities : FRAMES_READ_IN_THE_APP.large;
  const small = hasCities ? FRAMES_READ_IN_THE_APP.smallCities : FRAMES_READ_IN_THE_APP.small;
  return (isLarge ? large : small).map(([width, height]) => ({ left: 0, top: 0, width, height }));
}

function composeOpening(settings: GameSettings, stage: 'start' | 'midgame'): BoardScene {
  const state =
    stage === 'start' ? createInitialState(settings) : driveFixtureGame(settings, 'midgame');
  const view = buildSeatView(state, { kind: 'seat', seat: 0 });
  return composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
}

function isDiscCovered(centre: Point, radius: number, box: TagBox): boolean {
  const across = Math.max(0, Math.abs(centre.x - box.centre.x) - box.width / 2);
  const down = Math.max(0, Math.abs(centre.y - box.centre.y) - box.height / 2);
  return Math.hypot(across, down) < radius - ROUNDING;
}

function listCutTiles(scene: BoardScene, opened: Bounds): string[] {
  return scene.layout.tiles
    .filter((tile) => scene.drawsSea || tile.isLand)
    .filter(({ centre }) => !isTagInside({ centre, width: 1, height: HEX_RADIUS * 2 }, opened))
    .map((tile) => `tile ${tile.id} is cut`);
}

function listSmallTexts(scene: BoardScene, opening: OpenedBoard, pixelsPerUnit: number): string[] {
  const { smallestFont, ports } = opening;
  const radius = measureTokenRadius(smallestFont);
  const isSmall = (font: number) => font * pixelsPerUnit < SMALLEST_TEXT_PIXELS - ROUNDING;
  const numbers = scene.layout.tiles.flatMap(({ numberToken }) =>
    numberToken === null ? [] : [Math.max(radius * readTokenLook(numberToken).font, smallestFont)],
  );
  const rates = ports.map(({ tagScale }) => HEX_RADIUS * MARK.port.tagFont * tagScale);
  return [...numbers, ...rates].filter(isSmall).map((font) => `a text of ${font * pixelsPerUnit}`);
}

function listCoveringTags(scene: BoardScene, opening: OpenedBoard, viewport: Viewport): string[] {
  const { opened, smallestFont, ports } = opening;
  const numbers = boxNumbers(scene.layout, measureTokenRadius(smallestFont));
  const controls = measureControlKeepOuts(opened, viewport);
  const pieces = boxDrawnPieces(scene);
  const tags = ports.map(boxPortTag);
  return tags.flatMap((tag, index) => {
    const touches = (box: TagBox) => isOverlapping(tag, box);
    const onPieces = pieces.reduce((total, box) => total + measureOverlap(tag, box), 0);
    const faults = {
      'leaves the frame': !isTagInside(tag, opened),
      'covers a number': numbers.some(touches),
      'lies under a control': controls.some(touches),
      'covers another rate': tags.slice(index + 1).some(touches),
      'covers a coin': ports.some(({ coin }) => isDiscCovered(coin, PORT_COIN_RADIUS, tag)),
      'covers a piece': onPieces >= tag.width * tag.height * MOST_COVERED_SHARE,
    };
    return Object.entries(faults).flatMap(([fault, isTrue]) =>
      isTrue ? [`rate ${index} ${fault}`] : [],
    );
  });
}

function listFaults(scene: BoardScene, viewport: Viewport): string[] {
  const opening = openBoard(scene, viewport);
  const { opened } = opening;
  const pixelsPerUnit = viewport.width / opened.width;
  const hidden = countHiddenNumbers(opened, scene.layout.landCentres, viewport);
  const isStretched = Math.abs(pixelsPerUnit - viewport.height / opened.height) > ROUNDING;
  return [
    ...(isStretched ? ['the opening does not fit the frame'] : []),
    ...(hidden > 0 ? [`${hidden} numbers under a control`] : []),
    ...listCutTiles(scene, opened),
    ...listSmallTexts(scene, opening, pixelsPerUnit),
    ...listCoveringTags(scene, opening, viewport),
  ].map((fault) => `${viewport.width} x ${viewport.height}: ${fault}`);
}

// @FollowsBlueprint test-exhaustive-domain
describe.each(TABLES)('the board a table of $name opens on', ({ expansions, seatCount }) => {
  const settings: GameSettings = {
    ...makeFixtureSettings('base'),
    expansions: [...expansions],
    seatCount,
    mapLayout: 'standard',
  };
  const frames = listFrames(settings);

  it('shows every tile, number and rate of the standard map whole and clear', () => {
    const scene = composeOpening(settings, 'start');
    expect(frames.flatMap((frame) => listFaults(scene, frame))).toEqual([]);
  });

  it('shows every tile, number and rate of generated maps whole and clear', () => {
    for (const mapSeed of GENERATED_SEEDS) {
      const scene = composeOpening({ ...settings, mapLayout: 'generated', mapSeed }, 'start');
      expect(frames.flatMap((frame) => listFaults(scene, frame))).toEqual([]);
    }
  });

  it('keeps them so among the pieces of a game under way', () => {
    const scene = composeOpening(settings, 'midgame');
    expect(frames.flatMap((frame) => listFaults(scene, frame))).toEqual([]);
  });
});

function pick(zones: ReturnType<typeof measureControlKeepOuts>, index: number) {
  const zone = zones[index];
  if (zone === undefined) throw new Error(`no zone ${index}`);
  return zone;
}

describe('measureControlKeepOuts', () => {
  it('names in board units the corners the menu, the dice, the action button and the spectators cover', () => {
    const opened = { left: 3, top: 5, width: 4, height: 2 };
    const zones = measureControlKeepOuts(opened, VIEWPORT);
    expect(zones).toHaveLength(4);
    const edges = zones.map((zone) => ({
      left: zone.centre.x - zone.width / 2,
      right: zone.centre.x + zone.width / 2,
      top: zone.centre.y - zone.height / 2,
      bottom: zone.centre.y + zone.height / 2,
    }));
    const [menu, dice, action, spectators] = edges;
    expect([menu?.left, menu?.top]).toEqual([3, 5]);
    expect(dice?.right).toBeCloseTo(7, PRECISION);
    expect(dice?.top).toBeCloseTo(5, PRECISION);
    expect(action?.right).toBeCloseTo(7, PRECISION);
    expect(action?.bottom).toBeCloseTo(7, PRECISION);
    expect(spectators?.left).toBeCloseTo(3, PRECISION);
    expect(spectators?.bottom).toBeCloseTo(7, PRECISION);
    for (const [index, size] of Object.values(CONTROL_KEEP_OUT_PIXELS).entries()) {
      expect(pick(zones, index).width).toBeCloseTo(size.width / 100, PRECISION);
      expect(pick(zones, index).height).toBeCloseTo(size.height / 100, PRECISION);
    }
  });
});

describe('countHiddenNumbers', () => {
  it('counts a number as hidden as soon as its token reaches under a control', () => {
    const edge = CONTROL_KEEP_OUT_PIXELS.menu.width / 100;
    const radius = measureTokenRadius(measureSmallestFont(100));
    const beside = { x: edge + radius + 0.01, y: 0.3 };
    const under = { x: edge + radius - 0.01, y: 0.3 };
    expect(countHiddenNumbers(BOUNDS, [beside], VIEWPORT)).toBe(0);
    expect(countHiddenNumbers(BOUNDS, [beside, under, under], VIEWPORT)).toBe(2);
  });
});

describe('frameOpening', () => {
  it('centres the whole board at its widest while no control covers a number', () => {
    const tall = { ...VIEWPORT, height: 400 };
    expect(frameOpening(BOUNDS, [{ x: 2, y: 1 }], VIEWPORT)).toEqual(BOUNDS);
    expect(frameOpening(BOUNDS, [{ x: 2, y: 1 }], tall)).toEqual({ ...BOUNDS, top: -1, height: 4 });
  });

  it('slides the board where the frame has room, by the shortest way, before it shrinks it', () => {
    const roomy = { ...VIEWPORT, height: 300 };
    const underMenu = [{ x: 0.2, y: 0.2 }];
    const opened = frameOpening(BOUNDS, underMenu, roomy);
    expect(opened.width).toBe(4);
    expect(opened.top).toBeLessThan(-0.5);
    expect(opened.top).toBeGreaterThan(-1);
    expect(countHiddenNumbers(opened, underMenu, roomy)).toBe(0);
  });

  it('shrinks the board a little when sliding it is not enough, and never more than a tenth', () => {
    const edge = [{ x: 0.7, y: 0.5 }];
    const opened = frameOpening(BOUNDS, edge, VIEWPORT);
    expect(countHiddenNumbers(BOUNDS, edge, VIEWPORT)).toBe(1);
    expect(opened.width).toBeGreaterThan(4);
    expect(opened.width).toBeLessThanOrEqual(4 / 0.9);
    expect(countHiddenNumbers(opened, edge, VIEWPORT)).toBe(0);
  });

  it('takes the opening that hides the fewest numbers when none shows them all', () => {
    const corners = [
      { x: 0.1, y: 0.1 },
      { x: 3.9, y: 0.1 },
      { x: 0.7, y: 0.5 },
    ];
    const opened = frameOpening(BOUNDS, corners, VIEWPORT);
    expect(countHiddenNumbers(BOUNDS, corners, VIEWPORT)).toBe(3);
    expect(countHiddenNumbers(opened, corners, VIEWPORT)).toBe(2);
  });
});

describe('openBoard', () => {
  const scene = composeOpening(makeFixtureSettings('base'), 'start');

  it('draws the board as it is laid out until its frame has a size', () => {
    const asLaidOut = {
      opened: scene.layout.bounds,
      smallestFont: 0,
      ports: scene.layout.ports,
    };
    expect(openBoard(scene, null)).toEqual(asLaidOut);
    expect(openBoard(scene, { ...VIEWPORT, height: 0 })).toEqual(asLaidOut);
  });

  it('keeps each rate off the pieces drawn on the board', () => {
    const frame = { left: 0, top: 0, width: 374, height: 589 };
    const [free] = openBoard(scene, frame).ports;
    if (free === undefined) throw new Error('no port');
    const merchant = { at: free.tag, paint: { body: '', ink: '', fill: '', edge: '' } };
    const covered = { ...scene, merchant };
    const [moved] = openBoard(covered, frame).ports;
    if (moved === undefined) throw new Error('no port');
    expect(moved.tag).not.toEqual(free.tag);
    expect(isOverlapping(boxPortTag(moved), boxCoin(free.tag))).toBe(false);
  });
});
