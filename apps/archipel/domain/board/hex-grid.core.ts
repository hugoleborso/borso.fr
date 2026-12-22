import type { HexCoordinate } from './board.types';

interface HexSide {
  readonly direction: HexCoordinate;
  readonly flanks: readonly [HexCoordinate, HexCoordinate];
}

const EAST = { column: 1, row: 0 } as const;
const SOUTH_EAST = { column: 0, row: 1 } as const;
const SOUTH_WEST = { column: -1, row: 1 } as const;
const WEST = { column: -1, row: 0 } as const;
const NORTH_WEST = { column: 0, row: -1 } as const;
const NORTH_EAST = { column: 1, row: -1 } as const;

export const HEX_SIDES: readonly HexSide[] = [
  { direction: EAST, flanks: [NORTH_EAST, SOUTH_EAST] },
  { direction: SOUTH_EAST, flanks: [EAST, SOUTH_WEST] },
  { direction: SOUTH_WEST, flanks: [SOUTH_EAST, WEST] },
  { direction: WEST, flanks: [SOUTH_WEST, NORTH_WEST] },
  { direction: NORTH_WEST, flanks: [WEST, NORTH_EAST] },
  { direction: NORTH_EAST, flanks: [NORTH_WEST, EAST] },
];

const HORIZONTAL_SHIFT_PER_ROW = 0.5;
const ROW_HEIGHT_PER_COLUMN_WIDTH = 0.866_025_403_784_438_6;

// @FollowsBlueprint utils-geometry
export function stepFrom(origin: HexCoordinate, offset: HexCoordinate): HexCoordinate {
  return { column: origin.column + offset.column, row: origin.row + offset.row };
}

export function listNeighbours(origin: HexCoordinate): HexCoordinate[] {
  return HEX_SIDES.map((side) => stepFrom(origin, side.direction));
}

export function keyOfCoordinate(coordinate: HexCoordinate): string {
  return `${coordinate.column},${coordinate.row}`;
}

export function keyOfCoordinates(coordinates: readonly HexCoordinate[]): string {
  return coordinates.map(keyOfCoordinate).toSorted().join('|');
}

export function areNeighbours(left: HexCoordinate, right: HexCoordinate): boolean {
  const columnStep = right.column - left.column;
  const rowStep = right.row - left.row;
  return HEX_SIDES.some(
    (side) => side.direction.column === columnStep && side.direction.row === rowStep,
  );
}

export function compareReadingOrder(left: HexCoordinate, right: HexCoordinate): number {
  return left.row - right.row || left.column - right.column;
}

export function listRingAround(region: readonly HexCoordinate[]): HexCoordinate[] {
  const inside = new Set(region.map(keyOfCoordinate));
  const ring = new Map<string, HexCoordinate>();
  for (const neighbour of region.flatMap(listNeighbours)) {
    const key = keyOfCoordinate(neighbour);
    if (!inside.has(key)) ring.set(key, neighbour);
  }
  return [...ring.values()].toSorted(compareReadingOrder);
}

export function projectCentre(coordinate: HexCoordinate): { x: number; y: number } {
  return {
    x: coordinate.column + coordinate.row * HORIZONTAL_SHIFT_PER_ROW,
    y: coordinate.row * ROW_HEIGHT_PER_COLUMN_WIDTH,
  };
}
