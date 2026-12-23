import type { Expansion, GameSettings, SeatCount } from '@domain/game-settings.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { HEX_RADIUS, measureDistance } from '@site/lib/board/board-geometry.core';
import { measureTokenRadius, SMALLEST_TEXT_PIXELS } from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import {
  measureClash,
  measureSpill,
  type Shape,
  traceBox,
  traceDisc,
} from '@site/lib/board/board-shape.utils';
import { readTokenLook } from '@site/lib/board/board-token.utils';
import { traceWakes } from '@site/lib/board/board-wake.utils';
import type { StandingSprite } from '@site/lib/board/figure-atlas.core';
import {
  type PortLayout,
  traceCoin,
  traceCornerDot,
  traceFrame,
  traceTag,
  traceTile,
} from '@site/lib/board/port-placing.core';
import { driveFixtureGame } from './board-fixtures.core';
import { outlinePieces } from './board-obstacles.core';
import { measureControlKeepOuts, openBoard, type OpenedBoard } from './board-opening.core';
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

const SMALLEST_SCALE_A_PORT_FITS_WHOLE = 25;
const SMALLEST_SCALE_A_PORT_NEARLY_FITS = 20;
const INVISIBLE_PIXELS = 0.1;
const NEARLY_FITTING_PIXELS = 3.5;
export const RINGED_TILE_PIXELS = 1.1;

export function listFrames(settings: {
  readonly expansions: readonly Expansion[];
  readonly seatCount: SeatCount;
}): Viewport[] {
  const isLarge = settings.seatCount >= LARGE_TABLE;
  const hasCities = settings.expansions.includes('cities');
  const large = hasCities ? FRAMES_READ_IN_THE_APP.largeCities : FRAMES_READ_IN_THE_APP.large;
  const small = hasCities ? FRAMES_READ_IN_THE_APP.smallCities : FRAMES_READ_IN_THE_APP.small;
  return (isLarge ? large : small).map(([width, height]) => ({ left: 0, top: 0, width, height }));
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

export function composeOpening(settings: GameSettings, stage: 'start' | 'midgame'): BoardScene {
  const state =
    stage === 'start' ? createInitialState(settings) : driveFixtureGame(settings, 'midgame');
  const view = buildSeatView(state, { kind: 'seat', seat: 0 });
  return composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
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
  const isSmall = (font: number) => font * pixelsPerUnit < SMALLEST_TEXT_PIXELS - ROUNDING;
  const numbers = scene.layout.tiles.flatMap(({ numberToken }) =>
    numberToken === null ? [] : [Math.max(radius * readTokenLook(numberToken).font, smallestFont)],
  );
  const rates = ports.map(({ tagScale }) => HEX_RADIUS * MARK.port.tagFont * tagScale);
  return [...numbers, ...rates].filter(isSmall).map((font) => `a text of ${font * pixelsPerUnit}`);
}

function readAllowance(pixelsPerUnit: number, crowding: number): number {
  if (pixelsPerUnit >= SMALLEST_SCALE_A_PORT_FITS_WHOLE) return crowding;
  if (pixelsPerUnit >= SMALLEST_SCALE_A_PORT_NEARLY_FITS) return NEARLY_FITTING_PIXELS;
  return Infinity;
}

function findDeepest(shapes: readonly Shape[], measure: (shape: Shape) => number): number {
  return Math.max(0, ...shapes.map(measure));
}

function listPortFaults(
  scene: BoardScene,
  opening: OpenedBoard,
  viewport: Viewport,
  crowding: number,
): string[] {
  const { opened, smallestFont, ports } = opening;
  const { landCentres } = scene.layout;
  const pixelsPerUnit = viewport.width / opened.width;
  const allowance = readAllowance(pixelsPerUnit, crowding);
  const frame = traceFrame(opened);
  const tokenRadius = measureTokenRadius(smallestFont);
  const numbers = landCentres.map((centre) => traceDisc(centre, tokenRadius));
  const controls = measureControlKeepOuts(opened, viewport);
  const land = landCentres.map(traceTile);
  const dots = ports.flatMap((port) => port.corners.map(traceCornerDot));
  const pieces = outlinePieces(scene);
  return ports.flatMap((port: PortLayout, index) => {
    const tag = traceTag(port);
    const coin = traceCoin(port);
    const others = ports.slice(index + 1).flatMap((other) => [traceTag(other), traceCoin(other)]);
    const clashOnto = (shapes: readonly Shape[]) =>
      findDeepest(shapes, (shape) => Math.max(measureClash(tag, shape), measureClash(coin, shape)));
    const spillFrom = (hull: Shape) => Math.max(measureSpill(tag, hull), measureSpill(coin, hull));
    const depths = {
      'leaves the frame': { depth: spillFrom(frame), most: INVISIBLE_PIXELS },
      'covers a number': { depth: clashOnto(numbers), most: INVISIBLE_PIXELS },
      'lies under a control': { depth: clashOnto(controls), most: INVISIBLE_PIXELS },
      'covers another port': { depth: clashOnto(others), most: allowance },
      'leaves its sea tile': {
        depth: scene.drawsSea ? spillFrom(traceTile(port.sea)) : 0,
        most: allowance,
      },
      'lies on land': { depth: clashOnto(land), most: allowance },
      'covers a corner dot': { depth: clashOnto(dots), most: allowance },
      'covers the end of a wake': {
        depth: findDeepest(traceWakes(port), (wake) => measureClash(tag, wake)),
        most: allowance,
      },
      'has its rate under a piece': {
        depth: findDeepest(pieces, (figure) => measureClash(tag, figure)),
        most: allowance,
      },
    };
    const isApart = measureClash(tag, coin) === 0;
    return [
      ...(isApart ? [`port ${index} has its rate apart from its coin`] : []),
      ...Object.entries(depths).flatMap(([fault, { depth, most }]) =>
        depth * pixelsPerUnit > most
          ? [`port ${index} ${fault} by ${(depth * pixelsPerUnit).toFixed(2)} px`]
          : [],
      ),
    ];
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

export function listFaults(
  scene: BoardScene,
  viewport: Viewport,
  crowding = INVISIBLE_PIXELS,
): string[] {
  const opening = openBoard(scene, viewport);
  const { opened } = opening;
  const pixelsPerUnit = viewport.width / opened.width;
  const isStretched = Math.abs(pixelsPerUnit - viewport.height / opened.height) > ROUNDING;
  return [
    ...(isStretched ? ['the opening does not fit the frame'] : []),
    ...listHiddenNumbers(scene, opening, viewport),
    ...listCutTiles(scene, traceFrame(opened)),
    ...listSmallTexts(scene, opening, pixelsPerUnit),
    ...listPortFaults(scene, opening, viewport, crowding),
  ].map((fault) => `${viewport.width} x ${viewport.height}: ${fault}`);
}

export function isOnTheDrawnBoard(
  scene: BoardScene,
  point: { readonly x: number; readonly y: number },
): boolean {
  return scene.layout.tiles
    .filter((tile) => scene.drawsSea || tile.isLand)
    .some(({ centre }) => measureDistance(centre, point) < HEX_RADIUS + ROUNDING);
}
