import type {
  Board,
  EdgeId,
  NumberToken,
  PortTrade,
  Terrain,
  TileId,
  VertexId,
} from '@domain/board/board.types';
import { requireTile } from '@domain/board/board-graph.core';
import { isLandTile, readNumberToken, readTerrain } from '@domain/board/coast.core';
import { projectCentre } from '@domain/board/hex-grid.core';
import { boxBuilding, boxRoad, boxShip, type TagBox } from './figure-box.utils';
import {
  boxCoin,
  keepInside,
  measurePortTagWidth,
  placePortTag,
  PORT_COIN_RADIUS,
  PORT_TAG_HEIGHT,
} from './port-tag-placing.core';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  normalise,
  placeVertices,
  type Point,
} from './board-geometry.core';

export type TileLook = Exclude<Terrain, 'sea'> | 'sea' | 'hidden';

export interface TileLayout {
  readonly id: TileId;
  readonly centre: Point;
  readonly look: TileLook;
  readonly numberToken: NumberToken | null;
  readonly isLand: boolean;
}

export interface EdgeLayout {
  readonly id: EdgeId;
  readonly start: Point;
  readonly end: Point;
  readonly middle: Point;
  readonly degrees: number;
}

export interface PortLayout {
  readonly tile: TileId;
  readonly trade: PortTrade;
  readonly corners: readonly [Point, Point];
  readonly coin: Point;
  readonly tag: Point;
  readonly tagScale: number;
  readonly outward: Point;
}

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface BoardLayout {
  readonly figureBoxes: readonly TagBox[];
  readonly tiles: readonly TileLayout[];
  readonly vertices: ReadonlyMap<VertexId, Point>;
  readonly edges: ReadonlyMap<EdgeId, EdgeLayout>;
  readonly ports: readonly PortLayout[];
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
}

const HALF_HEX_WIDTH = 0.5;
const BOARD_MARGIN_ACROSS = 0.2;
const BOARD_MARGIN_DOWN = 0.32;
const COIN_BEYOND_COAST = 0.37;
const COIN_BEYOND_BUSY_COAST = 0.53;
const COIN_SIDESTEP = 0.13;
const PORT_CLEARANCE_IN_RADII = 0.15;
const HALF = 2;

const HALF_TURN_DEGREES = 180;

// @FollowsBlueprint utils-geometry
export function readTileLook(face: Board['tiles'][number]['face']): TileLook {
  return readTerrain(face) ?? 'hidden';
}

function layOutTile(tile: Board['tiles'][number]): TileLayout {
  return {
    id: tile.id,
    centre: projectCentre(tile.coordinate),
    look: readTileLook(tile.face),
    numberToken: readNumberToken(tile.face),
    isLand: tile.face.kind === 'hidden' || isLandTile(tile),
  };
}

function requirePoint(points: ReadonlyMap<VertexId, Point>, vertex: VertexId): Point {
  const point = points.get(vertex);
  if (point === undefined) throw new RangeError(`Vertex ${vertex} has no position`);
  return point;
}

function layOutEdge(
  edge: Board['edges'][number],
  vertices: ReadonlyMap<VertexId, Point>,
): EdgeLayout {
  const start = requirePoint(vertices, edge.vertices[0]);
  const end = requirePoint(vertices, edge.vertices[1]);
  return {
    id: edge.id,
    start,
    end,
    middle: averagePoints([start, end]),
    degrees: (Math.atan2(end.y - start.y, end.x - start.x) * HALF_TURN_DEGREES) / Math.PI,
  };
}

function stepAlong(origin: Point, direction: Point, distance: number): Point {
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance };
}

export function placePortCoin(
  corners: readonly [Point, Point],
  outward: Point,
  busyCorners: readonly Point[],
): Point {
  const coast = averagePoints(corners);
  const busy = corners.filter((corner) => busyCorners.some((point) => isSamePoint(point, corner)));
  const [onlyBusy, otherBusy] = busy;
  if (onlyBusy === undefined) return stepAlong(coast, outward, COIN_BEYOND_COAST);
  const pushed = stepAlong(coast, outward, COIN_BEYOND_BUSY_COAST);
  if (otherBusy !== undefined) return pushed;
  const away = normalise({ x: coast.x - onlyBusy.x, y: coast.y - onlyBusy.y });
  return stepAlong(pushed, away, COIN_SIDESTEP);
}

interface PortContext {
  readonly busyCorners: readonly Point[];
  readonly figureBoxes: readonly TagBox[];
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
}

type PortAtSea = Omit<PortLayout, 'tag' | 'tagScale'>;

function placePortAtSea(
  port: Board['ports'][number],
  board: Pick<Board, 'tiles'>,
  vertices: ReadonlyMap<VertexId, Point>,
  context: PortContext,
): PortAtSea {
  const corners = [
    requirePoint(vertices, port.vertices[0]),
    requirePoint(vertices, port.vertices[1]),
  ] as const;
  const sea = projectCentre(requireTile(board, port.tile).coordinate);
  const coast = averagePoints(corners);
  const outward = normalise({ x: sea.x - coast.x, y: sea.y - coast.y });
  const coin = keepInside(
    placePortCoin(corners, outward, context.busyCorners),
    context.bounds,
    PORT_COIN_RADIUS,
  );
  return { tile: port.tile, trade: port.trade, corners, coin, outward };
}

function tagPorts(ports: readonly PortAtSea[], context: PortContext): PortLayout[] {
  const taken: TagBox[] = [...ports.map((port) => boxCoin(port.coin)), ...context.figureBoxes];
  return ports.map((port) => {
    const width = measurePortTagWidth(port.trade);
    const tag = placePortTag({
      coin: port.coin,
      width,
      bounds: context.bounds,
      landCentres: context.landCentres,
      taken,
    });
    taken.push({ centre: tag, width, height: PORT_TAG_HEIGHT });
    return { ...port, tag, tagScale: 1 };
  });
}

export function measureBounds(points: readonly Point[], margin: Point): Bounds {
  const horizontals = points.map((point) => point.x);
  const verticals = points.map((point) => point.y);
  const left = Math.min(...horizontals) - margin.x;
  const top = Math.min(...verticals) - margin.y;
  return {
    left,
    top,
    width: Math.max(...horizontals) + margin.x - left,
    height: Math.max(...verticals) + margin.y - top,
  };
}

export function encloseBoxes(bounds: Bounds, boxes: readonly TagBox[], clearance: number): Bounds {
  const corners = boxes.flatMap((box) => {
    const reach = { x: box.width / HALF + clearance, y: box.height / HALF + clearance };
    return [
      { x: box.centre.x - reach.x, y: box.centre.y - reach.y },
      { x: box.centre.x + reach.x, y: box.centre.y + reach.y },
    ];
  });
  const far = { x: bounds.left + bounds.width, y: bounds.top + bounds.height };
  return measureBounds([{ x: bounds.left, y: bounds.top }, far, ...corners], { x: 0, y: 0 });
}

function listPortBoxes(ports: readonly PortLayout[]): TagBox[] {
  return ports.flatMap((port) => [
    boxCoin(port.coin),
    { centre: port.tag, width: measurePortTagWidth(port.trade), height: PORT_TAG_HEIGHT },
  ]);
}

function listHexExtremes(centre: Point): Point[] {
  return [
    { x: centre.x - HALF_HEX_WIDTH, y: centre.y - HEX_RADIUS },
    { x: centre.x + HALF_HEX_WIDTH, y: centre.y + HEX_RADIUS },
  ];
}

export interface LayoutOptions {
  readonly drawsSea: boolean;
  readonly busyVertices: readonly VertexId[];
  readonly sailedEdges?: readonly EdgeId[];
  readonly pavedEdges?: readonly EdgeId[];
}

export function layOutBoard(board: Board, options: LayoutOptions): BoardLayout {
  const { busyVertices, sailedEdges, pavedEdges } = options;
  const vertices = placeVertices(board);
  const tiles = board.tiles.map(layOutTile);
  const framed = tiles.filter((tile) => options.drawsSea || tile.isLand);
  const bounds = measureBounds(
    framed.flatMap((tile) => listHexExtremes(tile.centre)),
    { x: BOARD_MARGIN_ACROSS, y: BOARD_MARGIN_DOWN },
  );
  const edges = new Map(board.edges.map((edge) => [edge.id, layOutEdge(edge, vertices)]));
  const listEdges = (ids: readonly EdgeId[] | undefined) =>
    [...edges.values()].filter((edge) => ids?.includes(edge.id));
  const busyCorners = busyVertices.map((vertex) => requirePoint(vertices, vertex));
  const context = {
    figureBoxes: [
      ...listEdges(sailedEdges).map(boxShip),
      ...listEdges(pavedEdges).map(boxRoad),
      ...busyCorners.map(boxBuilding),
    ],
    busyCorners,
    bounds,
    landCentres: tiles.filter((tile) => tile.isLand).map((tile) => tile.centre),
  };
  const ports = tagPorts(
    board.ports.map((port) => placePortAtSea(port, board, vertices, context)),
    context,
  );
  return {
    tiles,
    vertices,
    edges,
    ports,
    bounds: encloseBoxes(bounds, listPortBoxes(ports), PORT_CLEARANCE_IN_RADII * HEX_RADIUS),
    landCentres: context.landCentres,
    figureBoxes: context.figureBoxes,
  };
}
