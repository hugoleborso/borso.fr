import type { ParseKeys } from 'i18next';
import type { Neighbour } from './around-layout.core';

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

export interface PlacedNeighbour {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
}

export type AroundShape = 'ring' | 'columns';

export interface AroundLayout {
  readonly placed: readonly PlacedNeighbour[];
  readonly shownIds: ReadonlySet<string>;
  readonly totalCount: number;
  readonly closedCount: number;
  readonly shape: AroundShape;
  readonly clearRadius: number;
}

interface Placement {
  readonly placed: PlacedNeighbour[];
  readonly radius: number;
}

const UNSCORED_CLOSENESS = -1;
const RING_LIMIT = 12;
const RING_MINIMUM_RADIUS = 70;
const RING_STEP = 7;
const RING_WIDTH_FACTOR = 0.62;
const RING_HEIGHT_FACTOR = 1.15;
const HALVING = 2;
const HALF_TURN = Math.PI;
const QUARTER_TURN = HALF_TURN / HALVING;
const FULL_TURN = HALF_TURN + HALF_TURN;
const ROW_HEIGHT = 30;
const COLUMN_RESERVED_HEIGHT = 90;
const MINIMUM_ROWS = 4;
const COLUMN_COUNT = 2;
const COLUMN_MINIMUM_OFFSET = 34;
const COLUMN_INSET = 150;
const COLUMN_ROW_OFFSET = 12;
const COLUMN_HALF_SPAN = 15;
const CLEAR_MARGIN = 90;
const LABEL_LIMIT = 26;
const CROWDED_LABEL_LIMIT = 19;
const CROWDED_THRESHOLD = 13;
const ELLIPSIS = '…';
const TRAILING_PARENTHESIS_PATTERN = / \(.*\)$/;

function compareCloseness(left: Neighbour, right: Neighbour): number {
  return (
    (right.closeness ?? UNSCORED_CLOSENESS) - (left.closeness ?? UNSCORED_CLOSENESS) ||
    right.degree - left.degree
  );
}

function compareByRole(left: Neighbour, right: Neighbour): number {
  return left.role.localeCompare(right.role) || compareCloseness(left, right);
}

function placeOnRing(ordered: readonly Neighbour[]): Placement {
  const radius = Math.max(RING_MINIMUM_RADIUS, ordered.length * RING_STEP);
  const placed = ordered.map((neighbour, index) => {
    const angle = -QUARTER_TURN + (index * FULL_TURN) / ordered.length;
    return {
      id: neighbour.id,
      x: radius * RING_WIDTH_FACTOR * Math.cos(angle),
      y: radius * RING_HEIGHT_FACTOR * Math.sin(angle),
      angle,
    };
  });
  return { placed, radius };
}

function placeInColumns(ordered: readonly Neighbour[], canvas: CanvasSize): Placement {
  const rows = Math.max(
    MINIMUM_ROWS,
    Math.floor((canvas.height - COLUMN_RESERVED_HEIGHT) / ROW_HEIGHT),
  );
  const kept = new Set(
    ordered
      .toSorted(compareCloseness)
      .slice(0, rows * COLUMN_COUNT)
      .map((neighbour) => neighbour.id),
  );
  const shown = ordered.filter((neighbour) => kept.has(neighbour.id));
  const half = Math.ceil(shown.length / COLUMN_COUNT);
  const offset = Math.max(COLUMN_MINIMUM_OFFSET, canvas.width / HALVING - COLUMN_INSET);
  const placed = shown.map((neighbour, index) => {
    const isRight = index >= half;
    const row = isRight ? index - half : index;
    const columnLength = isRight ? shown.length - half : half;
    return {
      id: neighbour.id,
      x: isRight ? offset : -offset,
      y: (row - (columnLength - 1) / HALVING) * ROW_HEIGHT + COLUMN_ROW_OFFSET,
      angle: isRight ? 0 : HALF_TURN,
    };
  });
  return { placed, radius: Math.max(offset, half * COLUMN_HALF_SPAN) };
}

// @FollowsBlueprint core-view-projection
export function placeNeighbours(
  neighbours: readonly Neighbour[],
  canvas: CanvasSize,
): AroundLayout {
  const ordered = neighbours.toSorted(compareByRole);
  const shape: AroundShape = ordered.length <= RING_LIMIT ? 'ring' : 'columns';
  const { placed, radius } =
    shape === 'ring' ? placeOnRing(ordered) : placeInColumns(ordered, canvas);
  return {
    placed,
    shownIds: new Set(placed.map((neighbour) => neighbour.id)),
    totalCount: neighbours.length,
    closedCount: neighbours.filter((neighbour) => neighbour.isClosed).length,
    shape,
    clearRadius: radius + CLEAR_MARGIN,
  };
}

const COLUMNS_ZOOM = 1;
const MINIMUM_REACH = 1;
const LABEL_ROOM_ACROSS_PX = 150;
const LABEL_ROOM_DOWN_PX = 40;
const META_LINE_ROOM_PX = 40;
const MINIMUM_ZOOM = 0.5;
const MAXIMUM_ZOOM = 3;

export function selectFitZoom(layout: AroundLayout, canvas: CanvasSize): number {
  if (layout.shape === 'columns') return COLUMNS_ZOOM;
  const reachAcross = Math.max(MINIMUM_REACH, ...layout.placed.map((placed) => Math.abs(placed.x)));
  const reachDown = Math.max(MINIMUM_REACH, ...layout.placed.map((placed) => Math.abs(placed.y)));
  const zoom = Math.min(
    (canvas.width / HALVING - LABEL_ROOM_ACROSS_PX) / reachAcross,
    (canvas.height / HALVING - LABEL_ROOM_DOWN_PX - META_LINE_ROOM_PX) / reachDown,
  );
  return Math.min(MAXIMUM_ZOOM, Math.max(MINIMUM_ZOOM, zoom));
}

export function selectMetaKey(layout: AroundLayout): ParseKeys {
  return layout.shape === 'columns' ? 'graph.around.meta-shown' : 'graph.around.meta';
}

export function cutLabel(title: string, shownCount: number): string {
  const bare = title.replace(TRAILING_PARENTHESIS_PATTERN, '');
  const limit = shownCount > CROWDED_THRESHOLD ? CROWDED_LABEL_LIMIT : LABEL_LIMIT;
  return bare.length > limit ? `${bare.slice(0, limit - 1)}${ELLIPSIS}` : bare;
}
