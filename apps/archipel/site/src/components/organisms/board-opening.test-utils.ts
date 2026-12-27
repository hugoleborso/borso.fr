import { isDeepStrictEqual } from 'node:util';
import type { GameSettings } from '@domain/game-settings.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { HEX_RADIUS, measureDistance } from '@site/lib/board/board-geometry.core';
import {
  measureTokenFont,
  SMALLEST_RATE_PIXELS,
  SMALLEST_TEXT_PIXELS,
} from '@site/lib/board/board-legibility.core';
import { traceWholePiers } from '@site/lib/board/board-pier.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { layOutSign, traceSign } from '@site/lib/board/board-port.utils';
import { unprojectGround } from '@site/lib/board/board-tilt.utils';
import {
  measureClash,
  measureSpill,
  type Shape,
  traceBox,
  traceGroundDisc,
} from '@site/lib/board/board-shape.utils';
import { outlineFigure, type StandingSprite } from '@site/lib/board/figure-atlas.core';
import {
  type PortLayout,
  traceCornerRoom,
  traceFrame,
  traceTile,
} from '@site/lib/board/port-placing.core';
import { driveFixtureGame } from './board-fixtures.core';
import { measureControlKeepOuts, openBoard, type OpenedBoard } from './board-opening.core';
import { type BoardScene, composeBoardScene } from './board-scene.core';
import type { Viewport } from './board-viewport.core';

const ROUNDING = 1e-9;

const FRAMES_READ_IN_THE_APP = {
  classic: [
    [312, 392],
    [367, 358],
    [367, 364],
    [367, 377],
    [367, 483],
    [367, 543],
    [367, 628],
    [382, 474],
    [382, 579],
    [382, 660],
    [404, 536],
    [504, 358],
    [504, 364],
    [724, 674],
    [916, 626],
    [1076, 806],
  ],
  cities: [
    [312, 362],
    [312, 402],
    [367, 328],
    [367, 334],
    [367, 347],
    [367, 447],
    [367, 507],
    [367, 592],
    [382, 444],
    [382, 543],
    [382, 624],
    [404, 500],
    [504, 328],
    [504, 334],
    [724, 674],
    [916, 626],
    [1076, 806],
  ],
} as const;

const RATE_WIDTH_IN_FONTS = 1.45;
const HALF = 0.5;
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

export interface FramedBoard {
  readonly scene: BoardScene;
  readonly viewport: Viewport;
  readonly board: OpenedBoard;
  readonly drawnTiles: readonly { readonly id: number; readonly shape: Shape }[];
  readonly land: readonly Shape[];
  readonly numbers: readonly Shape[];
  readonly servedCorners: readonly Shape[];
}

const FRAMED = new WeakMap<BoardScene, Map<Viewport, FramedBoard>>();

export function frameBoardOnce(scene: BoardScene, viewport: Viewport): FramedBoard {
  const known = FRAMED.get(scene) ?? new Map<Viewport, FramedBoard>();
  const framed = known.get(viewport) ?? frameBoard(scene, viewport);
  FRAMED.set(scene, known.set(viewport, framed));
  return framed;
}

function frameBoard(scene: BoardScene, viewport: Viewport): FramedBoard {
  const { landCentres, ports, tiles } = scene.layout;
  const board = openBoard(scene, viewport);
  return {
    scene,
    viewport,
    board,
    drawnTiles: tiles
      .filter((tile) => scene.drawsSea || tile.isLand)
      .map(({ id, centre }) => ({ id, shape: traceTile(centre) })),
    land: landCentres.map(traceTile),
    numbers: landCentres.map((centre) => traceGroundDisc(centre, board.tokenRadius)),
    servedCorners: ports.flatMap((port) => port.corners.map(traceCornerRoom)),
  };
}

export function reopenWith(framed: FramedBoard, figures: BoardScene['figures']): FramedBoard {
  const scene = { ...framed.scene, figures };
  return { ...framed, scene, board: openBoard(scene, framed.viewport, framed.board) };
}

const FRAMES = new Map<object, readonly Viewport[]>();

export function listFrames({ expansions }: Pick<GameSettings, 'expansions'>): readonly Viewport[] {
  const sizes = FRAMES_READ_IN_THE_APP[expansions.includes('cities') ? 'cities' : 'classic'];
  const frames =
    FRAMES.get(sizes) ?? sizes.map(([width, height]) => ({ left: 0, top: 0, width, height }));
  FRAMES.set(sizes, frames);
  return frames;
}

export function standOnServedCorners(
  scene: BoardScene,
  sprite: StandingSprite,
  corner: 0 | 1,
): BoardScene['figures'] {
  const standing = scene.layout.ports.map((port, index) => ({
    key: `${sprite}-${index}`,
    address: { kind: 'vertex', vertex: index } as const,
    sprite,
    colour: 'red' as const,
    at: port.corners[corner],
    isPlanned: false,
  }));
  return { ...scene.figures, standing };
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

function listCutTiles({ drawnTiles }: FramedBoard, frame: Shape): string[] {
  return drawnTiles
    .filter(({ shape }) => measureSpill(shape, frame) > ROUNDING)
    .map(({ id }) => `tile ${id} is cut`);
}

function listSmallTexts(scene: BoardScene, opening: OpenedBoard, pixelsPerUnit: number): string[] {
  const { smallestFont, tokenRadius, ports } = opening;
  const describeFont = (font: number) => `a text of ${font * pixelsPerUnit}`;
  const isSmall = (font: number, least: number) => font * pixelsPerUnit < least - ROUNDING;
  const numbers = scene.layout.tiles.flatMap(({ numberToken }) =>
    numberToken === null ? [] : [measureTokenFont(tokenRadius, smallestFont)],
  );
  const rates = ports.map((port) => layOutSign(port, smallestFont).rate.font);
  const unread = ports.filter((port) => layOutSign(port, smallestFont).icon.size === 0);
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
  const { at, font } = layOutSign(port, smallestFont).rate;
  const height = font * MARK.port.digitHeight;
  return traceBox({
    centre: { x: at.x, y: at.y - height * HALF },
    width: font * RATE_WIDTH_IN_FONTS,
    height,
  });
}

export function listOutlinesOver({ figures }: BoardScene): Shape[] {
  return [...figures.standing, ...figures.blockers].map((figure) =>
    outlineFigure(figure.sprite, figure.at),
  );
}

function listPortFaults(framed: FramedBoard, frame: Shape, pixelsPerUnit: number): string[] {
  const { scene, viewport, board, land, numbers, servedCorners } = framed;
  const { opened, smallestFont, ports } = board;
  const allowance = readAllowance(pixelsPerUnit);
  const controls = measureControlKeepOuts(opened, viewport);
  const pieces = listOutlinesOver(scene);
  const outlined = ports.map((port) => ({
    sign: traceSign(port),
    piers: traceWholePiers(port),
    rate: traceRate(port, smallestFont),
  }));
  return outlined.flatMap(({ sign, piers, rate }, index) => {
    const others = outlined.slice(index + 1);
    const otherPiers = others.flatMap((other) => other.piers);
    const clashOnto = (shapes: readonly Shape[]) =>
      findDeepest(shapes, (shape) => measureClash(sign, shape));
    const depths = {
      'leaves the frame': {
        depth: measureSpill(sign, frame),
        most: allowance.ofFrame,
      },
      'covers a number': { depth: clashOnto(numbers), most: allowance.ofPort },
      'lies under a control': { depth: clashOnto(controls), most: INVISIBLE_PIXELS },
      'covers another port': {
        depth: clashOnto(others.map((other) => other.sign)),
        most: allowance.ofPort,
      },
      'crosses the piers of another port': {
        depth: findDeepest(piers, (pier) =>
          findDeepest(otherPiers, (other) => measureClash(pier, other)),
        ),
        most: INVISIBLE_PIXELS,
      },
      'lies on land': {
        depth: clashOnto(land),
        most: allowance.ofBoard,
      },
      'covers a corner it serves': { depth: clashOnto(servedCorners), most: allowance.ofCorner },
      'has its rate under a piece': {
        depth: findDeepest(pieces, (outline) => measureClash(rate, outline)),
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
  const side = opening.tokenRadius * 2;
  const controls = measureControlKeepOuts(opening.opened, viewport);
  return scene.layout.landCentres
    .map((centre) => traceBox({ centre, width: side, height: side }))
    .filter((token) => controls.some((control) => measureClash(token, control) > ROUNDING))
    .map(() => 'a number lies under a control');
}

export function listFaults(framed: FramedBoard): string[] {
  const { scene, viewport, board } = framed;
  const { opened } = board;
  const frame = traceFrame(opened);
  const pixelsPerUnit = viewport.width / opened.width;
  const isStretched = Math.abs(pixelsPerUnit - viewport.height / opened.height) > ROUNDING;
  return [
    ...(isStretched ? ['the opening does not fit the frame'] : []),
    ...listHiddenNumbers(scene, board, viewport),
    ...listCutTiles(framed, frame),
    ...listSmallTexts(scene, board, pixelsPerUnit),
    ...listPortFaults(framed, frame, pixelsPerUnit),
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
