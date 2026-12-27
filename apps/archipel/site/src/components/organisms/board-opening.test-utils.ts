import { isDeepStrictEqual } from 'node:util';
import type { Expansion, GameSettings, SeatCount } from '@domain/game-settings.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { HEX_RADIUS, measureDistance } from '@site/lib/board/board-geometry.core';
import {
  measureNumeralFont,
  measureTokenRadius,
  SMALLEST_RATE_PIXELS,
  SMALLEST_TEXT_PIXELS,
} from '@site/lib/board/board-legibility.core';
import { traceWholePiers } from '@site/lib/board/board-pier.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { layOutSail } from '@site/lib/board/board-port.utils';
import { SEEN_DEPTH, unprojectGround } from '@site/lib/board/board-tilt.utils';
import {
  measureClash,
  measureSpill,
  type Shape,
  traceBox,
  traceGroundDisc,
} from '@site/lib/board/board-shape.utils';
import { readTokenLook } from '@site/lib/board/board-token.utils';
import { outlineFigure, type StandingSprite } from '@site/lib/board/figure-atlas.core';
import {
  type PortLayout,
  traceCornerRoom,
  traceFrame,
  traceHull,
  traceSail,
  traceTile,
} from '@site/lib/board/port-placing.core';
import { driveFixtureGame } from './board-fixtures.core';
import {
  type BoardOpening,
  measureControlKeepOuts,
  openBoard,
  type OpenedBoard,
  openLayout,
} from './board-opening.core';
import { type BoardScene, composeBoardScene } from './board-scene.core';
import type { Viewport } from './board-viewport.core';

const ROUNDING = 1e-9;
const LARGE_TABLE = 5;

const FRAMES_READ_IN_THE_APP = {
  small: [
    [359, 412],
    [374, 508],
    [374, 589],
    [359, 483],
    [359, 319],
    [374, 496],
    [355, 407],
    [359, 294],
    [304, 322],
  ],
  smallCities: [
    [359, 336],
    [374, 432],
    [374, 513],
    [359, 447],
    [359, 243],
    [374, 420],
    [355, 331],
    [359, 226],
    [359, 239],
    [496, 226],
    [304, 294],
  ],
  large: [
    [359, 352],
    [374, 448],
    [374, 529],
    [359, 483],
    [359, 247],
    [374, 424],
    [355, 347],
    [359, 294],
    [304, 322],
  ],
  largeCities: [
    [359, 276],
    [374, 372],
    [374, 453],
    [359, 447],
    [374, 348],
    [355, 271],
    [359, 226],
    [359, 239],
    [496, 226],
    [304, 294],
  ],
} as const;

const RATE_WIDTH_IN_FONTS = 1.45;
const INVISIBLE_PIXELS = 0.1;
const MOST_COVERED_PIXELS = [
  {
    fromScale: 30,
    ofPort: INVISIBLE_PIXELS,
    ofRate: 4.3,
    ofFrame: INVISIBLE_PIXELS,
    ofCorner: 12.5,
    ofBoard: 8,
  },
  {
    fromScale: 24,
    ofPort: INVISIBLE_PIXELS,
    ofRate: 4.3,
    ofFrame: 6,
    ofCorner: 12.5,
    ofBoard: 8,
  },
] as const;
const TOO_SMALL_TO_CLEAR = {
  ofPort: Infinity,
  ofRate: Infinity,
  ofFrame: Infinity,
  ofCorner: Infinity,
  ofBoard: Infinity,
};

const FRAMES = new Map<object, readonly Viewport[]>();

export function listFrames(settings: {
  readonly expansions: readonly Expansion[];
  readonly seatCount: SeatCount;
}): readonly Viewport[] {
  const isLarge = settings.seatCount >= LARGE_TABLE;
  const hasCities = settings.expansions.includes('cities');
  const large = hasCities ? FRAMES_READ_IN_THE_APP.largeCities : FRAMES_READ_IN_THE_APP.large;
  const small = hasCities ? FRAMES_READ_IN_THE_APP.smallCities : FRAMES_READ_IN_THE_APP.small;
  const sizes = isLarge ? large : small;
  const frames =
    FRAMES.get(sizes) ?? sizes.map(([width, height]) => ({ left: 0, top: 0, width, height }));
  FRAMES.set(sizes, frames);
  return frames;
}

export function standOnServedCorners(
  scene: BoardScene,
  sprite: StandingSprite,
  corner: 0 | 1,
): BoardScene {
  const standing = scene.layout.ports.map((port, index) => ({
    key: `${sprite}-${index}`,
    address: { kind: 'vertex', vertex: index } as const,
    sprite,
    colour: 'red' as const,
    at: port.corners[corner],
    isPlanned: false,
  }));
  return { ...scene, figures: { ...scene.figures, standing } };
}

const SCENES: BoardScene[] = [];

export function composeOpening(settings: GameSettings, stage: 'start' | 'midgame'): BoardScene {
  const state =
    stage === 'start' ? createInitialState(settings) : driveFixtureGame(settings, 'midgame');
  const view = buildSeatView(state, { kind: 'seat', seat: 0 });
  const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
  const same = SCENES.find((known) => isDeepStrictEqual(known, scene));
  if (same === undefined) SCENES.push(scene);
  return same ?? scene;
}

type FaultsByQuestion = Map<string, readonly string[]>;

const FAULTS = new WeakMap<BoardScene, Map<readonly Viewport[], FaultsByQuestion>>();

export function listFaultsOnce(
  scene: BoardScene,
  frames: readonly Viewport[],
  question: string,
  list: (frame: Viewport) => readonly string[],
): readonly string[] {
  const ofScene = FAULTS.get(scene) ?? new Map<readonly Viewport[], FaultsByQuestion>();
  const ofFrames: FaultsByQuestion = ofScene.get(frames) ?? new Map();
  const faults = ofFrames.get(question) ?? frames.flatMap(list);
  FAULTS.set(scene, ofScene.set(frames, ofFrames.set(question, faults)));
  return faults;
}

function listCutTiles(scene: BoardScene, frame: Shape): string[] {
  return scene.layout.tiles
    .filter((tile) => scene.drawsSea || tile.isLand)
    .filter(({ centre }) => measureSpill(traceTile(centre), frame) > ROUNDING)
    .map((tile) => `tile ${tile.id} is cut`);
}

function listSmallTexts(scene: BoardScene, opening: OpenedBoard, pixelsPerUnit: number): string[] {
  const { smallestFont, ports } = opening;
  const radius = measureTokenRadius(smallestFont);
  const describeFont = (font: number) => `a text of ${font * pixelsPerUnit}`;
  const isSmall = (font: number, least: number) => font * pixelsPerUnit < least - ROUNDING;
  const numbers = scene.layout.tiles.flatMap(({ numberToken }) =>
    numberToken === null
      ? []
      : [
          SEEN_DEPTH *
            Math.max(radius * readTokenLook(numberToken).font, measureNumeralFont(smallestFont)),
        ],
  );
  const rates = ports.map((port) => layOutSail(port, smallestFont).rate.font);
  const unread = ports.filter((port) => layOutSail(port, smallestFont).sign.height <= 0);
  return [
    ...numbers.filter((font) => isSmall(font, SMALLEST_TEXT_PIXELS)).map(describeFont),
    ...rates.filter((font) => isSmall(font, SMALLEST_RATE_PIXELS)).map(describeFont),
    ...unread.map(({ tile }) => `the port of tile ${tile} has no room for its resource`),
  ];
}

function readAllowance(pixelsPerUnit: number) {
  return (
    MOST_COVERED_PIXELS.find(({ fromScale }) => pixelsPerUnit >= fromScale) ?? TOO_SMALL_TO_CLEAR
  );
}

function findDeepest(shapes: readonly Shape[], measure: (shape: Shape) => number): number {
  return Math.max(0, ...shapes.map(measure));
}

export function traceRate(port: PortLayout, smallestFont: number): Shape {
  const { at, font } = layOutSail(port, smallestFont).rate;
  return traceBox({
    centre: at,
    width: font * RATE_WIDTH_IN_FONTS,
    height: font * MARK.port.digitHeight,
  });
}

export function listOutlinesBefore({ figures }: BoardScene, { ship }: PortLayout): Shape[] {
  return [...figures.standing, ...figures.blockers]
    .filter(({ at }) => at.y > ship.y)
    .map((figure) => outlineFigure(figure.sprite, figure.at));
}

function listPortFaults(scene: BoardScene, opening: OpenedBoard, viewport: Viewport): string[] {
  const { opened, smallestFont, ports } = opening;
  const { landCentres } = scene.layout;
  const pixelsPerUnit = viewport.width / opened.width;
  const allowance = readAllowance(pixelsPerUnit);
  const frame = traceFrame(opened);
  const tokenRadius = measureTokenRadius(smallestFont);
  const numbers = landCentres.map((centre) => traceGroundDisc(centre, tokenRadius));
  const controls = measureControlKeepOuts(opened, viewport);
  const land = landCentres.map(traceTile);
  const corners = ports.flatMap((port) => port.corners.map(traceCornerRoom));
  return ports.flatMap((port: PortLayout, index) => {
    const sail = traceSail(port);
    const hull = traceHull(port);
    const others = ports.slice(index + 1).flatMap((other) => [traceSail(other), traceHull(other)]);
    const clashOnto = (shapes: readonly Shape[]) =>
      findDeepest(shapes, (shape) =>
        Math.max(measureClash(sail, shape), measureClash(hull, shape)),
      );
    const depths = {
      'leaves the frame': {
        depth: Math.max(measureSpill(sail, frame), measureSpill(hull, frame)),
        most: allowance.ofFrame,
      },
      'covers a number': { depth: clashOnto(numbers), most: allowance.ofPort },
      'lies under a control': { depth: clashOnto(controls), most: INVISIBLE_PIXELS },
      'covers another port': { depth: clashOnto(others), most: allowance.ofPort },
      'crosses the piers of another port': {
        depth: findDeepest(traceWholePiers(port), (pier) =>
          findDeepest(ports.slice(index + 1).flatMap(traceWholePiers), (other) =>
            measureClash(pier, other),
          ),
        ),
        most: INVISIBLE_PIXELS,
      },
      'has its hull on land': {
        depth: findDeepest(land, (tile) => measureClash(hull, tile)),
        most: allowance.ofBoard,
      },
      'covers a corner it serves': { depth: clashOnto(corners), most: allowance.ofCorner },
      'has its rate under a piece': {
        depth: findDeepest(listOutlinesBefore(scene, port), (outline) =>
          measureClash(traceRate(port, smallestFont), outline),
        ),
        most: allowance.ofRate,
      },
    };
    return Object.entries(depths).flatMap(([fault, { depth, most }]) =>
      depth * pixelsPerUnit > most
        ? [`port ${index} ${fault} by ${(depth * pixelsPerUnit).toFixed(2)} px`]
        : [],
    );
  });
}

function listHiddenNumbers(scene: BoardScene, opening: OpenedBoard, viewport: Viewport): string[] {
  const side = measureTokenRadius(opening.smallestFont) * 2;
  const controls = measureControlKeepOuts(opening.opened, viewport);
  return scene.layout.landCentres
    .map((centre) => traceBox({ centre, width: side, height: side }))
    .filter((token) => controls.some((control) => measureClash(token, control) > ROUNDING))
    .map(() => 'a number lies under a control');
}

const OPENINGS = new WeakMap<BoardScene['layout'], Map<Viewport, BoardOpening>>();

export function openLayoutOnce(scene: BoardScene, viewport: Viewport): BoardOpening {
  const known = OPENINGS.get(scene.layout) ?? new Map<Viewport, BoardOpening>();
  const opening = known.get(viewport) ?? openLayout(scene.layout, viewport);
  OPENINGS.set(scene.layout, known.set(viewport, opening));
  return opening;
}

export function openBoardOnce(scene: BoardScene, viewport: Viewport): OpenedBoard {
  return openBoard(scene, viewport, openLayoutOnce(scene, viewport));
}

export function listFaults(scene: BoardScene, viewport: Viewport): string[] {
  const opening = openBoardOnce(scene, viewport);
  const { opened } = opening;
  const pixelsPerUnit = viewport.width / opened.width;
  const isStretched = Math.abs(pixelsPerUnit - viewport.height / opened.height) > ROUNDING;
  return [
    ...(isStretched ? ['the opening does not fit the frame'] : []),
    ...listHiddenNumbers(scene, opening, viewport),
    ...listCutTiles(scene, traceFrame(opened)),
    ...listSmallTexts(scene, opening, pixelsPerUnit),
    ...listPortFaults(scene, opening, viewport),
  ].map((fault) => `${viewport.width} x ${viewport.height}: ${fault}`);
}

export function isOnTheDrawnBoard(
  scene: BoardScene,
  point: { readonly x: number; readonly y: number },
): boolean {
  return scene.layout.tiles
    .filter((tile) => scene.drawsSea || tile.isLand)
    .some(
      ({ centre }) =>
        measureDistance(unprojectGround(centre), unprojectGround(point)) < HEX_RADIUS + ROUNDING,
    );
}
