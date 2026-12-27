import type { Board, HexCoordinate, VertexId } from '@domain/board/board.types';
import { requireTile } from '@domain/board/board-graph.core';
import {
  HEX_SIDES,
  keyOfCoordinate,
  keyOfCoordinates,
  projectCentre,
  stepFrom,
} from '@domain/board/hex-grid.core';
import { projectGround } from './board-tilt.utils';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type CornerTriple = readonly [HexCoordinate, HexCoordinate, HexCoordinate];

type Candidates = ReadonlyMap<VertexId, readonly CornerTriple[]>;

const CORNERS_PER_HEX = 6;
const DEGREES_PER_CORNER = 60;
const FIRST_CORNER_DEGREES = -90;
const HALF_TURN_DEGREES = 180;
const SHARED_BY_AN_EDGE = 2;
const HEX_RADIUS_SQUARED_INVERSE = 3;

const CORNER_TOLERANCE = 1e-6;

export const HEX_RADIUS = 1 / Math.sqrt(HEX_RADIUS_SQUARED_INVERSE);
export const HEX_HALF_WIDTH = 0.5;

// @FollowsBlueprint utils-geometry
export function listGroundHexCorners(centre: Point, radius: number): Point[] {
  return Array.from({ length: CORNERS_PER_HEX }, (_, index) => {
    const angle =
      ((FIRST_CORNER_DEGREES + DEGREES_PER_CORNER * index) * Math.PI) / HALF_TURN_DEGREES;
    return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
  });
}

// @FollowsBlueprint utils-geometry
export function listHexCorners(centre: Point, radius: number): Point[] {
  return listGroundHexCorners({ x: 0, y: 0 }, radius).map((corner) => {
    const { x, y } = projectGround(corner);
    return { x: centre.x + x, y: centre.y + y };
  });
}

export function averagePoints(points: readonly Point[]): Point {
  const total = points.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), {
    x: 0,
    y: 0,
  });
  return { x: total.x / points.length, y: total.y / points.length };
}

export function measureDistance(start: Point, end: Point): number {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

export function normalise(vector: Point): Point {
  const length = Math.hypot(vector.x, vector.y);
  return { x: vector.x / length, y: vector.y / length };
}

export function isSamePoint(left: Point, right: Point): boolean {
  // Stryker disable next-line ConditionalExpression,EqualityOperator: equivalent mutant, points this far apart across are at least as far apart in all, only slower to measure.
  if (Math.abs(right.x - left.x) >= CORNER_TOLERANCE) return false;
  return measureDistance(left, right) < CORNER_TOLERANCE;
}

export function listCornerTriples(origin: HexCoordinate): CornerTriple[] {
  return HEX_SIDES.map(
    (side) => [origin, stepFrom(origin, side.direction), stepFrom(origin, side.flanks[1])] as const,
  );
}

function countShared(left: CornerTriple, right: CornerTriple): number {
  const keys = new Set(left.map(keyOfCoordinate));
  return right.filter((coordinate) => keys.has(keyOfCoordinate(coordinate))).length;
}

function listCandidates(
  coordinates: readonly HexCoordinate[],
  existing: ReadonlySet<string>,
): CornerTriple[] {
  const wanted = keyOfCoordinates(coordinates);
  const around = new Map(
    coordinates.flatMap(listCornerTriples).map((triple) => [keyOfCoordinates(triple), triple]),
  );
  return [...around.values()].filter(
    (triple) =>
      keyOfCoordinates(triple.filter((coordinate) => existing.has(keyOfCoordinate(coordinate)))) ===
      wanted,
  );
}

function readOptions(candidates: Candidates, vertex: VertexId): readonly CornerTriple[] {
  const options = candidates.get(vertex);
  if (options === undefined) throw new RangeError(`No vertex ${vertex} on this board`);
  return options;
}

function keepConsistent(candidates: Candidates, board: Pick<Board, 'vertices'>): Candidates {
  const taken = new Set(
    [...candidates.values()]
      .filter((options) => options.length === 1)
      .flatMap((options) => options.map(keyOfCoordinates)),
  );
  return new Map(
    board.vertices.map((vertex) => {
      const options = readOptions(candidates, vertex.id);
      const isSettled = options.length === 1;
      if (isSettled) return [vertex.id, options];
      const kept = options.filter(
        (triple) =>
          !taken.has(keyOfCoordinates(triple)) &&
          vertex.neighbours.every((neighbour) =>
            readOptions(candidates, neighbour).some(
              (other) => countShared(triple, other) === SHARED_BY_AN_EDGE,
            ),
          ),
      );
      return [vertex.id, kept];
    }),
  );
}

function countOptions(candidates: Candidates): number {
  return [...candidates.values()].reduce((total, options) => total + options.length, 0);
}

function settle(start: Candidates, board: Pick<Board, 'vertices'>): Candidates {
  let previous = start;
  let current = keepConsistent(start, board);
  while (countOptions(current) < countOptions(previous)) {
    previous = current;
    current = keepConsistent(current, board);
  }
  return current;
}

function fixFirstOpenVertex(candidates: Candidates): Candidates | null {
  const open = [...candidates].find(([, options]) => options.length > 1);
  if (open === undefined) return null;
  const [vertex, options] = open;
  return new Map(
    [...candidates].map(([id, kept]) => [id, id === vertex ? options.slice(0, 1) : kept]),
  );
}

export function resolveVertexTriples(
  board: Pick<Board, 'tiles' | 'vertices'>,
): ReadonlyMap<VertexId, CornerTriple> {
  const existing = new Set(board.tiles.map((tile) => keyOfCoordinate(tile.coordinate)));
  let candidates = settle(
    new Map(
      board.vertices.map((vertex) => [
        vertex.id,
        listCandidates(
          vertex.tiles.map((tile) => requireTile(board, tile).coordinate),
          existing,
        ),
      ]),
    ),
    board,
  );
  for (
    let fixed = fixFirstOpenVertex(candidates);
    fixed !== null;
    fixed = fixFirstOpenVertex(candidates)
  ) {
    candidates = settle(fixed, board);
  }
  return new Map(
    [...candidates].flatMap(([vertex, options]) =>
      options.map((triple) => [vertex, triple] as const),
    ),
  );
}

export function projectTileCentre(coordinate: HexCoordinate): Point {
  return projectGround(projectCentre(coordinate));
}

export function projectCorner(triple: readonly HexCoordinate[]): Point {
  return averagePoints(triple.map(projectTileCentre));
}

export function placeVertices(
  board: Pick<Board, 'tiles' | 'vertices'>,
): ReadonlyMap<VertexId, Point> {
  return new Map(
    [...resolveVertexTriples(board)].map(([vertex, triple]) => [vertex, projectCorner(triple)]),
  );
}
