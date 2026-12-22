import type { Point } from './board-geometry.core';

export interface Shape {
  readonly points: readonly Point[];
  readonly normals: readonly Point[];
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

// @FollowsBlueprint utils-geometry
export function traceShape(points: readonly Point[]): Shape {
  const across = points.map((point) => point.x);
  const down = points.map((point) => point.y);
  return {
    points,
    normals: listNormals(points),
    left: Math.min(...across),
    right: Math.max(...across),
    top: Math.min(...down),
    bottom: Math.max(...down),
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

export function isWithin({ x, y }: Point, reach: number, shape: Shape): boolean {
  return (
    x + reach > shape.left &&
    x - reach < shape.right &&
    y + reach > shape.top &&
    y - reach < shape.bottom
  );
}

function measureReach({ points }: Shape, { x, y }: Point): number {
  return points.reduce((reach, point) => Math.max(reach, point.x * x + point.y * y), -Infinity);
}

function measureDepth(pushed: Shape, other: Shape): number {
  return pushed.normals.reduce((depth, normal) => {
    const opposite = { x: -normal.x, y: -normal.y };
    return Math.min(depth, measureReach(pushed, normal) + measureReach(other, opposite));
  }, Infinity);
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
  return hull.normals.reduce(
    (spill, normal) => Math.max(spill, measureReach(shape, normal) - measureReach(hull, normal)),
    0,
  );
}
