export interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const PILL_EXTENTS = ['whole', 'short', 'state', 'dot'] as const;

export type PillExtent = (typeof PILL_EXTENTS)[number];

export interface Surroundings {
  readonly place: Box;
  readonly padding: number;
  readonly lines: readonly Box[];
  readonly controls: readonly Box[];
}

export interface PillPlace {
  readonly top: number;
  readonly right: number;
}

export interface PlacedPill extends PillPlace {
  readonly extent: PillExtent;
}

const EXTENTS_WITH_TEXT = ['whole', 'short', 'state'] as const satisfies readonly PillExtent[];
export const PILL_GAP_PX = 6;
const SMALLEST_MARGIN_PX = 16;
const FIRST_LINE_CENTRE_PX = 30;
const TALLEST_ROOM_PX = 240;
const HALF = 0.5;

export function isDrawn({ width, height }: Size): boolean {
  return width > 1 && height > 1;
}

function halfwayOf(start: number, end: number): number {
  return (start + end) * HALF;
}

function readRoom({ place, padding }: Surroundings): Box {
  const margin = Math.max(SMALLEST_MARGIN_PX, padding);
  return {
    top: place.top,
    bottom: Math.min(place.bottom, place.top + TALLEST_ROOM_PX),
    left: place.left + margin,
    right: place.right - margin,
  };
}

function listLineCentres({ place, lines }: Surroundings): readonly number[] {
  if (lines.length === 0) return [place.top + FIRST_LINE_CENTRE_PX];
  return lines
    .map(({ top, bottom }) => halfwayOf(top, bottom))
    .toSorted((higher, lower) => higher - lower);
}

function findFreePlace({ width, height }: Size, around: Surroundings): PillPlace | null {
  const room = readRoom(around);
  const taken = [...around.lines, ...around.controls];
  const isFree = ({ top, right }: PillPlace): boolean => {
    const bottom = top + height;
    const left = right - width;
    const isInRoom = top >= room.top && bottom <= room.bottom && left >= room.left;
    const isOverSomething = taken.some(
      (box) =>
        box.right > left - PILL_GAP_PX &&
        box.left < right + PILL_GAP_PX &&
        box.top < bottom &&
        box.bottom > top,
    );
    return isInRoom && right <= room.right && !isOverSomething;
  };
  const tops = listLineCentres(around).map((centre) => centre - height * HALF);
  const rights = [room.right, ...taken.map((box) => box.left - PILL_GAP_PX)].toSorted(
    (nearer, farther) => farther - nearer,
  );
  const places = rights.flatMap((right) => tops.map((top) => ({ top, right })));
  return places.find(isFree) ?? null;
}

// @FollowsBlueprint core-decision
export function placePill(
  sizeOf: Readonly<Record<PillExtent, Size>>,
  around: Surroundings,
): PlacedPill {
  for (const extent of EXTENTS_WITH_TEXT) {
    const free = findFreePlace(sizeOf[extent], around);
    if (free !== null) return { extent, ...free };
  }
  const { width, height } = sizeOf.dot;
  const marginCentre = halfwayOf(readRoom(around).right, around.place.right);
  return {
    extent: 'dot',
    top: Math.min(...listLineCentres(around)) - height * HALF,
    right: marginCentre + width * HALF,
  };
}
