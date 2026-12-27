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
import { measureFigureReach } from './figure-atlas.core';
import {
  averagePoints,
  HEX_RADIUS,
  normalise,
  placeVertices,
  type Point,
  projectTileCentre,
} from './board-geometry.core';
import { measureNearestBerth, traceSign } from './board-port.utils';
import { MARK } from './board-proportions.utils';
import { projectGround, unprojectGround } from './board-tilt.utils';

export type TerrainLook = Exclude<Terrain, 'sea'>;

export type TileLook = TerrainLook | 'sea' | 'hidden';

export interface TileLayout {
  readonly id: TileId;
  readonly centre: Point;
  readonly look: TileLook;
  readonly numberToken: NumberToken | null;
  readonly isLand: boolean;
}

export interface PaintedTileLayout extends TileLayout {
  readonly look: TerrainLook;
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

export type BoardSize = 'base' | 'large' | 'sea';

export interface BoardLayout {
  readonly size: BoardSize;
  readonly tiles: readonly TileLayout[];
  readonly vertices: ReadonlyMap<VertexId, Point>;
  readonly edges: ReadonlyMap<EdgeId, EdgeLayout>;
  readonly ports: readonly PortAnchor[];
  readonly bounds: Bounds;
  readonly landCentres: readonly Point[];
  readonly shoreCentres: readonly Point[];
}

const HALF_HEX_WIDTH = 0.5;
const HALF_TURN_DEGREES = 180;
const BASE_LAND_TILES = 19;

// @FollowsBlueprint utils-geometry
export function readTileLook(face: Board['tiles'][number]['face']): TileLook {
  return readTerrain(face) ?? 'hidden';
}

export function isPaintedTile(tile: TileLayout): tile is PaintedTileLayout {
  return tile.look !== 'sea' && tile.look !== 'hidden';
}

function layOutTile(tile: Board['tiles'][number]): TileLayout {
  return {
    id: tile.id,
    centre: projectTileCentre(tile.coordinate),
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
  const sea = projectTileCentre(requireTile(board, port.tile).coordinate);
  const coast = averagePoints(corners);
  const outward = normalise(unprojectGround({ x: sea.x - coast.x, y: sea.y - coast.y }));
  return { tile: port.tile, trade: port.trade, corners, sea, outward };
}

function boxPorts(ports: readonly PortAnchor[], size: BoardSize) {
  const scale = MARK.port.scale[size];
  const signs = ports.map(({ corners, outward }) => {
    const coast = averagePoints(corners);
    const { y } = projectGround(outward);
    return traceSign({
      sign: { x: coast.x, y: coast.y + y * measureNearestBerth(scale) },
      scale,
    });
  });
  return {
    top: Math.min(...signs.map((sign) => sign.top)),
    bottom: Math.max(...signs.map((sign) => sign.bottom)),
  };
}

function readBoardSize(landTiles: number, isSeaDrawn: boolean): BoardSize {
  if (isSeaDrawn) return 'sea';
  return landTiles > BASE_LAND_TILES ? 'large' : 'base';
}

function frameBoard(
  tiles: readonly TileLayout[],
  ports: readonly PortAnchor[],
  size: BoardSize,
): Bounds {
  const across = tiles.map(({ centre }) => centre.x);
  const down = tiles.map(({ centre }) => centre.y);
  const reach = measureFigureReach();
  const left = Math.min(...across) - HALF_HEX_WIDTH + reach.left;
  const signs = boxPorts(ports, size);
  const tileReach = projectGround({ x: 0, y: HEX_RADIUS }).y;
  const top = Math.min(Math.min(...down) - tileReach + reach.top, signs.top);
  const bottom = Math.max(Math.max(...down) + tileReach + reach.bottom, signs.bottom);
  return {
    left,
    top,
    width: Math.max(...across) + HALF_HEX_WIDTH + reach.right - left,
    height: bottom - top,
  };
}

export function layOutBoard(board: Board, isSeaDrawn: boolean): BoardLayout {
  const vertices = placeVertices(board);
  const tiles = board.tiles.map(layOutTile);
  const land = tiles.filter((tile) => tile.isLand);
  const ports = board.ports.map((port) => anchorPort(port, board, vertices));
  const size = readBoardSize(land.length, isSeaDrawn);
  return {
    size,
    tiles,
    vertices,
    edges: new Map(board.edges.map((edge) => [edge.id, layOutEdge(edge, vertices)])),
    ports,
    bounds: frameBoard(isSeaDrawn ? tiles : land, ports, size),
    landCentres: land.map((tile) => tile.centre),
    shoreCentres: tiles.filter(isPaintedTile).map((tile) => tile.centre),
  };
}
