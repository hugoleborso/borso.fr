import type { ParseKeys } from 'i18next';
import { LABEL_LIFT_PX, type LabelPlace, placeLabel, SHOWN_RADIUS } from './around-drawing.core';
import {
  isOverlapping,
  type LabelBox,
  type MeasureText,
  measureLabelHeight,
  measureLabelWidth,
  type WrappedLabel,
  wrapLabel,
} from './around-label.core';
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

export interface AroundLayout {
  readonly placed: readonly PlacedNeighbour[];
  readonly shownIds: ReadonlySet<string>;
  readonly totalCount: number;
  readonly closedCount: number;
  readonly clearRadius: number;
  readonly labelById: ReadonlyMap<string, WrappedLabel>;
  readonly zoom: number;
}

type LabelPoint = Omit<PlacedNeighbour, 'id'>;

interface LabelledNeighbour {
  readonly neighbour: Neighbour;
  readonly label: WrappedLabel;
}

interface LabelledPlace {
  readonly place: PlacedNeighbour;
  readonly label: WrappedLabel;
}

interface Placement {
  readonly labelled: readonly LabelledPlace[];
  readonly radius: number;
  readonly zoom: number;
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
const COLUMN_COUNT = 2;
const MINIMUM_SHOWN = 2;
const COLUMN_MINIMUM_OFFSET = 34;
const COLUMN_INSET = 155;
const COLUMN_ROW_GAP = 6;
const COUNT_LINE_ROOM_PX = 36;
const EDGE_ROOM_PX = 4;
const CLEAR_MARGIN = 90;
const COLUMNS_ZOOM = 1;
const MINIMUM_REACH = 1;
const LABEL_ROOM_ACROSS_PX = 150;
const LABEL_ROOM_DOWN_PX = 40;
const META_LINE_ROOM_PX = 40;
const MINIMUM_ZOOM = 0.5;
const MAXIMUM_ZOOM = 3;
const WIDTH_LEFT_OF_ANCHOR = { left: 0, center: 0.5, right: 1 } as const;

function compareCloseness(left: Neighbour, right: Neighbour): number {
  return (
    (right.closeness ?? UNSCORED_CLOSENESS) - (left.closeness ?? UNSCORED_CLOSENESS) ||
    right.degree - left.degree
  );
}

function compareByRole(left: Neighbour, right: Neighbour): number {
  return left.role.localeCompare(right.role) || compareCloseness(left, right);
}

function selectRingZoom(places: readonly PlacedNeighbour[], canvas: CanvasSize): number {
  const reachAcross = Math.max(MINIMUM_REACH, ...places.map((place) => Math.abs(place.x)));
  const reachDown = Math.max(MINIMUM_REACH, ...places.map((place) => Math.abs(place.y)));
  const zoom = Math.min(
    (canvas.width / HALVING - LABEL_ROOM_ACROSS_PX) / reachAcross,
    (canvas.height / HALVING - LABEL_ROOM_DOWN_PX - META_LINE_ROOM_PX) / reachDown,
  );
  return Math.min(MAXIMUM_ZOOM, Math.max(MINIMUM_ZOOM, zoom));
}

function anchorLabel(place: LabelPoint, zoom: number, labelHeight: number): LabelPlace {
  const point = { x: place.x * zoom, y: place.y * zoom };
  return placeLabel(point, place, SHOWN_RADIUS * zoom, labelHeight, COLUMNS_ZOOM);
}

function selectLabelRoom(place: LabelPoint, zoom: number, canvas: CanvasSize): number {
  const anchor = anchorLabel(place, zoom, 0);
  const roomToEdge = canvas.width / HALVING - Math.abs(anchor.x) - EDGE_ROOM_PX;
  return anchor.align === 'center' ? roomToEdge * HALVING : roomToEdge;
}

function measureBox(
  { place, label }: LabelledPlace,
  zoom: number,
  measureText: MeasureText,
): LabelBox {
  const height = measureLabelHeight(label);
  const width = measureLabelWidth(label, measureText);
  const anchor = anchorLabel(place, zoom, height);
  const left = anchor.x - width * WIDTH_LEFT_OF_ANCHOR[anchor.align];
  return { left, right: left + width, top: anchor.y, bottom: anchor.y + height };
}

function placeOnRing(
  ordered: readonly Neighbour[],
  canvas: CanvasSize,
  measureText: MeasureText,
): Placement | null {
  if (ordered.length > RING_LIMIT) return null;
  const radius = Math.max(RING_MINIMUM_RADIUS, ordered.length * RING_STEP);
  const places = ordered.map((neighbour, index) => {
    const angle = -QUARTER_TURN + (index * FULL_TURN) / ordered.length;
    return {
      id: neighbour.id,
      x: radius * RING_WIDTH_FACTOR * Math.cos(angle),
      y: radius * RING_HEIGHT_FACTOR * Math.sin(angle),
      angle,
      neighbour,
    };
  });
  const zoom = selectRingZoom(places, canvas);
  const labelled = places.map(({ neighbour, ...place }) => ({
    place,
    label: wrapLabel(neighbour, selectLabelRoom(place, zoom, canvas), measureText),
  }));
  const boxes = labelled.map((entry) => measureBox(entry, zoom, measureText));
  const hasOverlap = boxes.some((box, index) =>
    boxes.slice(index + 1).some((other) => isOverlapping(box, other)),
  );
  return hasOverlap ? null : { labelled, radius, zoom };
}

function measureColumn(labels: readonly WrappedLabel[]): number {
  return labels.reduce((height, label) => height + measureLabelHeight(label) + COLUMN_ROW_GAP, 0);
}

function placeColumn(
  column: readonly LabelledNeighbour[],
  side: Pick<PlacedNeighbour, 'x' | 'angle'>,
): LabelledPlace[] {
  const top =
    (COUNT_LINE_ROOM_PX - measureColumn(column.map((entry) => entry.label))) / HALVING +
    LABEL_LIFT_PX;
  return column.map(({ neighbour, label }, index) => ({
    place: {
      ...side,
      id: neighbour.id,
      y: top + measureColumn(column.slice(0, index).map((entry) => entry.label)),
    },
    label,
  }));
}

function placeInColumns(
  ordered: readonly Neighbour[],
  canvas: CanvasSize,
  measureText: MeasureText,
  pickedId: string | null,
): Placement {
  const offset = Math.max(COLUMN_MINIMUM_OFFSET, canvas.width / HALVING - COLUMN_INSET);
  const room = selectLabelRoom({ x: offset, y: 0, angle: 0 }, COLUMNS_ZOOM, canvas);
  const closest = ordered
    .map((neighbour) => ({ neighbour, label: wrapLabel(neighbour, room, measureText) }))
    .toSorted((left, right) => compareCloseness(left.neighbour, right.neighbour));
  const isPicked = (entry: LabelledNeighbour): boolean => entry.neighbour.id === pickedId;
  const pickedFirst = closest.toSorted(
    (left, right) => Number(isPicked(right)) - Number(isPicked(left)),
  );
  const splitInColumns = (count: number) => {
    const kept = new Set(pickedFirst.slice(0, count));
    const shown = closest
      .filter((entry) => kept.has(entry))
      .toSorted((left, right) => compareByRole(left.neighbour, right.neighbour));
    const half = Math.ceil(shown.length / COLUMN_COUNT);
    return { left: shown.slice(0, half), right: shown.slice(half) };
  };
  const heightLeft = canvas.height - COUNT_LINE_ROOM_PX;
  const isFitting = (count: number): boolean =>
    Object.values(splitInColumns(count)).every(
      (column) => measureColumn(column.map((entry) => entry.label)) <= heightLeft,
    );
  const counts = closest.map((_entry, index) => closest.length - index);
  const { left, right } = splitInColumns(counts.find(isFitting) ?? MINIMUM_SHOWN);
  return {
    labelled: [
      ...placeColumn(left, { x: -offset, angle: HALF_TURN }),
      ...placeColumn(right, { x: offset, angle: 0 }),
    ],
    radius: Math.max(offset, measureColumn(left.map((entry) => entry.label)) / HALVING),
    zoom: COLUMNS_ZOOM,
  };
}

// @FollowsBlueprint core-view-projection
export function placeNeighbours(
  neighbours: readonly Neighbour[],
  canvas: CanvasSize,
  measureText: MeasureText,
  pickedId: string | null = null,
): AroundLayout {
  const ordered = neighbours.toSorted(compareByRole);
  const ring = placeOnRing(ordered, canvas, measureText);
  const { labelled, radius, zoom } = ring ?? placeInColumns(ordered, canvas, measureText, pickedId);
  return {
    placed: labelled.map(({ place }) => place),
    shownIds: new Set(labelled.map(({ place }) => place.id)),
    totalCount: neighbours.length,
    closedCount: neighbours.filter((neighbour) => neighbour.isClosed).length,
    clearRadius: radius + CLEAR_MARGIN,
    labelById: new Map(labelled.map(({ place, label }) => [place.id, label])),
    zoom,
  };
}

export function selectMetaKey(layout: AroundLayout): ParseKeys {
  return layout.totalCount > RING_LIMIT || layout.shownIds.size < layout.totalCount
    ? 'graph.around.meta-shown'
    : 'graph.around.meta';
}
