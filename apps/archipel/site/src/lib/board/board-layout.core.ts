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
import { measureFigureReach } from './figure-atlas.core';
import {
  averagePoints,
  HEX_RADIUS,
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

export interface PortAnchor {
  readonly tile: TileId;
  readonly trade: PortTrade;
  readonly corners: readonly [Point, Point];
  readonly sea: Point;
  readonly outward: Point;
}

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface BoardLayout {
  readonly tiles: readonly TileLayout[];
  readonly vertices: ReadonlyMap<VertexId, Point>;
  readonly edges: ReadonlyMap<EdgeId, EdgeLayout>;
  readonly ports: readonly PortAnchor[];
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
}

const HALF_HEX_WIDTH = 0.5;
const CLEARANCE = 0.04;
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

function anchorPort(
  port: Board['ports'][number],
  board: Pick<Board, 'tiles'>,
  vertices: ReadonlyMap<VertexId, Point>,
): PortAnchor {
  const corners = [
    requirePoint(vertices, port.vertices[0]),
    requirePoint(vertices, port.vertices[1]),
  ] as const;
  const sea = projectCentre(requireTile(board, port.tile).coordinate);
  const coast = averagePoints(corners);
  const outward = normalise({ x: sea.x - coast.x, y: sea.y - coast.y });
  return { tile: port.tile, trade: port.trade, corners, sea, outward };
}

function frameTiles(tiles: readonly TileLayout[]): Bounds {
  const across = tiles.map(({ centre }) => centre.x);
  const down = tiles.map(({ centre }) => centre.y);
  const reach = measureFigureReach();
  const left = Math.min(...across) - HALF_HEX_WIDTH + reach.left - CLEARANCE;
  const top = Math.min(...down) - HEX_RADIUS + reach.top - CLEARANCE;
  return {
    left,
    top,
    width: Math.max(...across) + HALF_HEX_WIDTH + reach.right + CLEARANCE - left,
    height: Math.max(...down) + HEX_RADIUS + reach.bottom + CLEARANCE - top,
  };
}

export function layOutBoard(board: Board, isSeaDrawn: boolean): BoardLayout {
  const vertices = placeVertices(board);
  const tiles = board.tiles.map(layOutTile);
  const land = tiles.filter((tile) => tile.isLand);
  return {
    tiles,
    vertices,
    edges: new Map(board.edges.map((edge) => [edge.id, layOutEdge(edge, vertices)])),
    ports: board.ports.map((port) => anchorPort(port, board, vertices)),
    bounds: frameTiles(isSeaDrawn ? tiles : land),
    landCentres: land.map((tile) => tile.centre),
  };
}
