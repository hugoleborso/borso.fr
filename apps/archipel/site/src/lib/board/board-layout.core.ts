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
import { boxBuilding, boxRoad, boxShip, isOverlapping, type TagBox } from './figure-box.utils';
import {
  averagePoints,
  HEX_RADIUS,
  isSamePoint,
  measureDistance,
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
const COIN_RADIUS_IN_RADII = 0.27;
const TAG_HEIGHT_IN_RADII = 0.36;
const GENERIC_TAG_WIDTH_IN_RADII = 0.6;
const RESOURCE_TAG_WIDTH_IN_RADII = 0.9;
const TAG_GAP_IN_RADII = 0.1;
const PORT_CLEARANCE_IN_RADII = 0.15;
const HALF = 2;

export const PORT_COIN_RADIUS = COIN_RADIUS_IN_RADII * HEX_RADIUS;
export const PORT_TAG_HEIGHT = TAG_HEIGHT_IN_RADII * HEX_RADIUS;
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

export function measurePortTagWidth(trade: PortTrade): number {
  const widthInRadii =
    trade.kind === 'resource' ? RESOURCE_TAG_WIDTH_IN_RADII : GENERIC_TAG_WIDTH_IN_RADII;
  return widthInRadii * HEX_RADIUS;
}

export function isTagInside(box: TagBox, bounds: Bounds): boolean {
  return (
    box.centre.x - box.width / HALF >= bounds.left &&
    box.centre.x + box.width / HALF <= bounds.left + bounds.width &&
    box.centre.y - box.height / HALF >= bounds.top &&
    box.centre.y + box.height / HALF <= bounds.top + bounds.height
  );
}

function measureClearance(centre: Point, landCentres: readonly Point[]): number {
  return Math.min(...landCentres.map((land) => measureDistance(centre, land)));
}

export interface TagRequest {
  readonly coin: Point;
  readonly width: number;
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
  readonly taken: readonly TagBox[];
}

export function placePortTag(request: TagRequest): Point {
  const { coin, width, bounds, landCentres, taken } = request;
  const gap = PORT_COIN_RADIUS + TAG_GAP_IN_RADII * HEX_RADIUS;
  const across = keepInside(coin, bounds, width / HALF).x;
  const below = { x: across, y: coin.y + gap + PORT_TAG_HEIGHT / HALF };
  const candidates = [
    below,
    { x: across, y: coin.y - gap - PORT_TAG_HEIGHT / HALF },
    { x: coin.x + gap + width / HALF, y: coin.y },
    { x: coin.x - gap - width / HALF, y: coin.y },
  ].map((centre) => ({ centre, width, height: PORT_TAG_HEIGHT }));
  const countOverlaps = (box: TagBox) => taken.filter((other) => isOverlapping(box, other)).length;
  const [best] = candidates
    .filter((box) => isTagInside(box, bounds))
    .toSorted(
      (left, right) =>
        countOverlaps(left) - countOverlaps(right) ||
        measureClearance(right.centre, landCentres) - measureClearance(left.centre, landCentres),
    );
  return best?.centre ?? keepInside(below, bounds, PORT_TAG_HEIGHT / HALF);
}

export function boxCoin(coin: Point): TagBox {
  return { centre: coin, width: PORT_COIN_RADIUS * HALF, height: PORT_COIN_RADIUS * HALF };
}

interface PortContext {
  readonly busyCorners: readonly Point[];
  readonly figureBoxes: readonly TagBox[];
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
}

type PortAtSea = Omit<PortLayout, 'tag'>;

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
    return { ...port, tag };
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

export function keepInside(point: Point, bounds: Bounds, inset: number): Point {
  return {
    x: Math.min(Math.max(point.x, bounds.left + inset), bounds.left + bounds.width - inset),
    y: Math.min(Math.max(point.y, bounds.top + inset), bounds.top + bounds.height - inset),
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
