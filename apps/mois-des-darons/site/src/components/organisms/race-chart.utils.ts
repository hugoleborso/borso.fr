import type { Race } from '../../lib/queries/standings.queries';

const WHOLE = 100;
const DECIMAL_BASE = 10;
const HALF = 0.5;
const GRID_SHARES = [HALF, 1];
const LABEL_GAP = 7;
const MOST_LABELS = 8;

interface RaceMark {
  readonly memberId: string;
  readonly pseudo: string;
  readonly points: number;
  readonly markTop: number;
}

export interface RaceLabel extends RaceMark {
  readonly labelTop: number;
}

export interface PlotReading {
  readonly dayIndex: number;
  readonly top: number;
}

export interface PointerSpot {
  readonly clientX: number;
  readonly clientY: number;
}

interface PlotBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function selectScaleTop(race: Race): number {
  const highest = Math.max(1, ...race.lines.flatMap((line) => line.cumulativePoints));
  const halfMagnitude = HALF * DECIMAL_BASE ** Math.floor(Math.log10(highest));
  return Math.ceil(highest / halfMagnitude) * halfMagnitude;
}

export function listGridValues(scaleTop: number): readonly number[] {
  return GRID_SHARES.map((share) => share * scaleTop).filter((value) => Number.isInteger(value));
}

export function placeDay(dayIndex: number, dayCount: number): number {
  return dayCount <= 1 ? WHOLE : (dayIndex / (dayCount - 1)) * WHOLE;
}

export function placePoints(points: number, scaleTop: number): number {
  return WHOLE - (points / scaleTop) * WHOLE;
}

// @FollowsBlueprint utils-geometry
export function traceLine(cumulativePoints: readonly number[], scaleTop: number): string {
  return cumulativePoints
    .map((points, dayIndex) =>
      [placeDay(dayIndex, cumulativePoints.length), placePoints(points, scaleTop)].join(','),
    )
    .join(' ');
}

function listMarks(race: Race, dayIndex: number, scaleTop: number): readonly RaceMark[] {
  return race.lines
    .map(({ memberId, pseudo, cumulativePoints }) => {
      const points = cumulativePoints[dayIndex] ?? 0;
      return { memberId, pseudo, points, markTop: placePoints(points, scaleTop) };
    })
    .toSorted((left, right) => right.points - left.points);
}

export function placeLabels(
  race: Race,
  dayIndex: number,
  scaleTop: number,
  memberIdsAlwaysNamed: readonly (string | null)[],
): readonly RaceLabel[] {
  const named = listMarks(race, dayIndex, scaleTop).filter(
    ({ memberId }, position) => position < MOST_LABELS || memberIdsAlwaysNamed.includes(memberId),
  );
  let lowestFree = 0;
  const pushedDown = named.map((mark) => {
    const labelTop = Math.max(mark.markTop, lowestFree);
    lowestFree = labelTop + LABEL_GAP;
    return { ...mark, labelTop };
  });
  return pushedDown.map((label, position) => {
    const labelsBelow = pushedDown.length - 1 - position;
    return { ...label, labelTop: Math.min(label.labelTop, WHOLE - labelsBelow * LABEL_GAP) };
  });
}

export function readPlot(box: PlotBox, pointer: PointerSpot, dayCount: number): PlotReading {
  const share = Math.min(1, Math.max(0, (pointer.clientX - box.left) / box.width));
  return {
    dayIndex: Math.round(share * (dayCount - 1)),
    top: ((pointer.clientY - box.top) / box.height) * WHOLE,
  };
}

export function isFollowingPointer(pressedAt: PointerSpot | null, spot: PointerSpot): boolean {
  if (pressedAt === null) return true;
  const across = Math.abs(spot.clientX - pressedAt.clientX);
  return across > Math.abs(spot.clientY - pressedAt.clientY);
}

export function selectNearestRival(
  race: Race,
  reading: PlotReading,
  scaleTop: number,
  ownMemberId: string,
): string | null {
  const [nearest] = listMarks(race, reading.dayIndex, scaleTop)
    .filter(({ memberId }) => memberId !== ownMemberId)
    .toSorted(
      (left, right) => Math.abs(left.markTop - reading.top) - Math.abs(right.markTop - reading.top),
    );
  return nearest?.memberId ?? null;
}

export type LineRole = 'own' | 'rival' | 'other';

export function selectLineRole(
  memberId: string,
  ownMemberId: string,
  rivalId: string | null,
): LineRole {
  if (memberId === ownMemberId) return 'own';
  return memberId === rivalId ? 'rival' : 'other';
}
