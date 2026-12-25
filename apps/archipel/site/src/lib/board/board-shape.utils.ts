import type { Point } from './board-geometry.core';
import { projectGround } from './board-tilt.utils';

export interface Side {
  readonly normal: Point;
  readonly reach: number;
}

export interface Shape {
  readonly points: readonly Point[];
  readonly normals: readonly Point[];
  readonly sides: readonly Side[];
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Box {
  readonly centre: Point;
  readonly width: number;
  readonly height: number;
}

export interface Trims {
  readonly topLeft: number;
  readonly topRight: number;
  readonly bottomLeft: number;
  readonly bottomRight: number;
}

const HALF = 2;
const ORIGIN: Point = { x: 0, y: 0 };
const NO_TRIMS: Trims = { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 };
const ROUND_CORNER_TRIM = HALF - Math.SQRT2;

function listNormals(points: readonly Point[]): Point[] {
  const ends = [...points.slice(1), ...points];
  return points.flatMap((start, index) =>
    ends.slice(index, index + 1).flatMap((end) => {
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      if (length === 0) return [];
      return [{ x: (end.y - start.y) / length, y: (start.x - end.x) / length }];
    }),
  );
}

function measureReach(points: readonly Point[], across: number, down: number): number {
  let reach = -Infinity;
  for (const point of points) reach = Math.max(reach, point.x * across + point.y * down);
  return reach;
}

// @FollowsBlueprint utils-geometry
export function traceShape(points: readonly Point[]): Shape {
  let normals: readonly Point[] | undefined;
  let sides: readonly Side[] | undefined;
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return {
    points,
    left,
    right,
    top,
    bottom,
    get normals() {
      normals ??= listNormals(points);
      return normals;
    },
    get sides() {
      sides ??= this.normals.map((normal) => ({
        normal,
        reach: measureReach(points, normal.x, normal.y),
      }));
      return sides;
    },
  };
}

export function moveShape(shape: Shape, shift: Point): Shape {
  let points: readonly Point[] | undefined;
  let sides: readonly Side[] | undefined;
  return {
    get points() {
      points ??= shape.points.map(({ x, y }) => ({ x: x + shift.x, y: y + shift.y }));
      return points;
    },
    normals: shape.normals,
    left: shape.left + shift.x,
    right: shape.right + shift.x,
    top: shape.top + shift.y,
    bottom: shape.bottom + shift.y,
    get sides() {
      sides ??= shape.sides.map(({ normal, reach }) => ({
        normal,
        reach: reach + normal.x * shift.x + normal.y * shift.y,
      }));
      return sides;
    },
  };
}

export function traceTrimmedBox({ centre, width, height }: Box, trims: Trims): Shape {
  const left = centre.x - width / HALF;
  const top = centre.y - height / HALF;
  const right = left + width;
  const bottom = top + height;
  return traceShape([
    { x: left + trims.topLeft, y: top },
    { x: right - trims.topRight, y: top },
    { x: right, y: top + trims.topRight },
    { x: right, y: bottom - trims.bottomRight },
    { x: right - trims.bottomRight, y: bottom },
    { x: left + trims.bottomLeft, y: bottom },
    { x: left, y: bottom - trims.bottomLeft },
    { x: left, y: top + trims.topLeft },
  ]);
}

export function traceBox(box: Box): Shape {
  return traceTrimmedBox(box, NO_TRIMS);
}

export function traceRoundedBox(box: Box, radius: number): Shape {
  const trim = radius * ROUND_CORNER_TRIM;
  return traceTrimmedBox(box, {
    topLeft: trim,
    topRight: trim,
    bottomLeft: trim,
    bottomRight: trim,
  });
}

export function traceDisc(centre: Point, radius: number): Shape {
  const side = radius * HALF;
  return traceRoundedBox({ centre, width: side, height: side }, radius);
}

export function traceGroundDisc(centre: Point, radius: number): Shape {
  return traceShape(
    traceDisc(ORIGIN, radius).points.map((point) => {
      const { x, y } = projectGround(point);
      return { x: centre.x + x, y: centre.y + y };
    }),
  );
}

export function isWithin({ x, y }: Point, reach: number, shape: Shape): boolean {
  return (
    x + reach > shape.left &&
    x - reach < shape.right &&
    y + reach > shape.top &&
    y - reach < shape.bottom
  );
}

function measureDepth(pushed: Shape, other: Shape): number {
  let depth = Infinity;
  for (const { normal, reach } of pushed.sides) {
    depth = Math.min(depth, reach + measureReach(other.points, -normal.x, -normal.y));
    // Stryker disable next-line ConditionalExpression,EqualityOperator: equivalent mutant, shapes a side tells apart measure zero below, only slower.
    if (depth <= 0) return 0;
  }
  return depth;
}

export function measureClash(first: Shape, second: Shape): number {
  // Stryker disable ConditionalExpression,LogicalOperator,EqualityOperator: equivalent mutant, shapes apart also measure zero below, only slower.
  const isApart =
    first.right <= second.left ||
    second.right <= first.left ||
    first.bottom <= second.top ||
    second.bottom <= first.top;
  if (isApart) return 0;
  // Stryker restore ConditionalExpression,LogicalOperator,EqualityOperator
  return Math.max(0, Math.min(measureDepth(first, second), measureDepth(second, first)));
}

export function measureSpill(shape: Shape, hull: Shape): number {
  let spill = 0;
  for (const { normal, reach } of hull.sides)
    spill = Math.max(spill, measureReach(shape.points, normal.x, normal.y) - reach);
  return spill;
}
