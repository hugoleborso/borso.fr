import { averagePoints, type Point } from './board-geometry.core';
const HALF = 2;
const SHIP_WIDTH = 0.44;
const SHIP_HEIGHT = 0.35;
const SHIP_LIFT = 0.09;
const BUILDING_SIDE = 0.34;
const BUILDING_LIFT = 0.05;
const ROAD_THICKNESS = 0.12;

export interface TagBox {
  readonly centre: Point;
  readonly width: number;
  readonly height: number;
}

interface EdgeEnds {
  readonly start: Point;
  readonly end: Point;
}

// @FollowsBlueprint utils-geometry
export function boxShip({ start, end }: EdgeEnds): TagBox {
  const middle = averagePoints([start, end]);
  return {
    centre: { x: middle.x, y: middle.y - SHIP_LIFT },
    width: SHIP_WIDTH,
    height: SHIP_HEIGHT,
  };
}

export function boxBuilding(corner: Point): TagBox {
  return {
    centre: { x: corner.x, y: corner.y - BUILDING_LIFT },
    width: BUILDING_SIDE,
    height: BUILDING_SIDE,
  };
}

export function boxRoad({ start, end }: EdgeEnds): TagBox {
  return {
    centre: averagePoints([start, end]),
    width: Math.abs(end.x - start.x) + ROAD_THICKNESS / HALF,
    height: Math.abs(end.y - start.y) + ROAD_THICKNESS / HALF,
  };
}

export function isOverlapping(first: TagBox, second: TagBox): boolean {
  return (
    Math.abs(first.centre.x - second.centre.x) < (first.width + second.width) / HALF &&
    Math.abs(first.centre.y - second.centre.y) < (first.height + second.height) / HALF
  );
}

export function measureOverlap(first: TagBox, second: TagBox): number {
  const reachOf = (start: number, end: number, size: number, otherSize: number) =>
    Math.min(size, otherSize, (size + otherSize) / HALF - Math.abs(start - end));
  const across = reachOf(first.centre.x, second.centre.x, first.width, second.width);
  const down = reachOf(first.centre.y, second.centre.y, first.height, second.height);
  return Math.max(0, across) * Math.max(0, down);
}

export function measureGap(box: TagBox, point: Point): number {
  return Math.hypot(
    Math.max(0, Math.abs(point.x - box.centre.x) - box.width / HALF),
    Math.max(0, Math.abs(point.y - box.centre.y) - box.height / HALF),
  );
}
