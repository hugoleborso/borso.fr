export interface ReconnectPerson {
  readonly page: string;
  readonly title: string;
  readonly closeness: number | null;
  readonly silentDays: number;
}

export interface ScatterPlot {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface ScatterPoint {
  readonly page: string;
  readonly title: string;
  readonly closeness: number;
  readonly silentDays: number;
  readonly label: string | null;
  readonly labelX: number;
  readonly x: number;
  readonly y: number;
  readonly isBeyondThreshold: boolean;
}

export interface ScatterLayout {
  readonly plot: ScatterPlot;
  readonly points: readonly ScatterPoint[];
  readonly dayTicks: readonly { readonly days: number; readonly x: number }[];
  readonly closenessLines: readonly { readonly closeness: number; readonly y: number }[];
  readonly thresholdX: number;
}

export const NEGLECT_THRESHOLD_DAYS = 90;
const PLOT_LEFT = 22;
const PLOT_RIGHT_MARGIN = 14;
const PLOT_TOP = 22;
const PLOT_BOTTOM_MARGIN = 30;
const DAY_AXIS_MINIMUM = 120;
const DAY_AXIS_STEP = 30;
const FIRST_DAY_TICK = 15;
const DOUBLING_TICK_COUNT = 5;
const TICK_GROWTH = 2;
const DAY_TICKS = [
  0,
  ...Array.from(
    { length: DOUBLING_TICK_COUNT },
    (_unused, index) => FIRST_DAY_TICK * TICK_GROWTH ** index,
  ),
];
const LOWEST_GRIDLINE = 3;
const GRIDLINE_COUNT = 3;
const CLOSENESS_LINES = Array.from(
  { length: GRIDLINE_COUNT },
  (_unused, index) => LOWEST_GRIDLINE + index,
);
const CLOSENESS_CEILING = 5.5;
const CLOSENESS_MARGIN = 0.5;
const DEFAULT_CLOSENESS_FLOOR = 2.5;
const SPREAD_STEP_PX = 11;
const SPREAD_BUCKET_FACTOR = 1.6;
const HALVING = 2;
const LABEL_CLEARANCE_X = 46;
const LABEL_CLEARANCE_Y = 13;
const LABEL_EDGE_PX = 30;
const TRAILING_PARENTHESIS_PATTERN = / \(.*\)$/;
const WORD_SEPARATOR = ' ';

// @FollowsBlueprint core-view-projection
export function shortenName(title: string): string {
  const [first = '', second] = title
    .replace(TRAILING_PARENTHESIS_PATTERN, '')
    .split(WORD_SEPARATOR)
    .filter((word) => word !== '');
  return second === undefined ? first : `${first} ${second.charAt(0)}.`;
}

export function selectDayAxisEnd(people: readonly ReconnectPerson[]): number {
  const longest = Math.max(0, ...people.map((person) => person.silentDays));
  return Math.max(DAY_AXIS_MINIMUM, Math.ceil(longest / DAY_AXIS_STEP) * DAY_AXIS_STEP);
}

export function placeDays(days: number, axisEnd: number, plot: ScatterPlot): number {
  return plot.left + (plot.right - plot.left) * Math.sqrt(Math.max(0, days) / axisEnd);
}

function selectClosenessFloor(closenesses: readonly number[]): number {
  return Math.min(DEFAULT_CLOSENESS_FLOOR, ...closenesses.map((value) => value - CLOSENESS_MARGIN));
}

export function placeCloseness(closeness: number, floor: number, plot: ScatterPlot): number {
  return (
    plot.bottom - ((plot.bottom - plot.top) * (closeness - floor)) / (CLOSENESS_CEILING - floor)
  );
}

function isScored(
  person: ReconnectPerson,
): person is ReconnectPerson & { readonly closeness: number } {
  return person.closeness !== null;
}

export interface PlotPoint {
  readonly x: number;
  readonly y: number;
}

function isLabelClear(placed: readonly PlotPoint[], candidate: PlotPoint): boolean {
  return !placed.some(
    (other) =>
      Math.abs(other.x - candidate.x) < LABEL_CLEARANCE_X &&
      Math.abs(other.y - candidate.y) < LABEL_CLEARANCE_Y,
  );
}

export function selectClearLabels(positions: readonly PlotPoint[]): boolean[] {
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, a placeholder string has no coordinates, so every distance to it is NaN and never clashes.
  const labelled: PlotPoint[] = [];
  return positions.map((position) => {
    const isClear = isLabelClear(labelled, position);
    if (isClear) labelled.push(position);
    return isClear;
  });
}

export function layoutScatter(
  people: readonly ReconnectPerson[],
  width: number,
  height: number,
): ScatterLayout {
  const plot = {
    left: PLOT_LEFT,
    right: width - PLOT_RIGHT_MARGIN,
    top: PLOT_TOP,
    bottom: height - PLOT_BOTTOM_MARGIN,
  };
  const scored = people.filter(isScored);
  const axisEnd = selectDayAxisEnd(scored);
  const floor = selectClosenessFloor(scored.map((person) => person.closeness));
  const spreadCounts = new Map<string, number>();
  const placed = scored
    .toSorted((left, right) => right.silentDays - left.silentDays)
    .map((person) => {
      const bucket = `${String(person.closeness)}_${String(Math.round(Math.sqrt(person.silentDays) * SPREAD_BUCKET_FACTOR))}`;
      const rank = spreadCounts.get(bucket) ?? 0;
      spreadCounts.set(bucket, rank + 1);
      const direction = rank % HALVING === 1 ? 1 : -1;
      return {
        person,
        x: placeDays(person.silentDays, axisEnd, plot),
        y:
          placeCloseness(person.closeness, floor, plot) +
          direction * Math.ceil(rank / HALVING) * SPREAD_STEP_PX,
      };
    });
  const clearLabels = selectClearLabels(placed);
  const points = placed.map(({ person, x, y }, index) => ({
    x,
    y,
    labelX: Math.min(Math.max(x, LABEL_EDGE_PX), width - LABEL_EDGE_PX),
    page: person.page,
    title: person.title,
    closeness: person.closeness,
    silentDays: person.silentDays,
    label: clearLabels[index] === true ? shortenName(person.title) : null,
    isBeyondThreshold: person.silentDays >= NEGLECT_THRESHOLD_DAYS,
  }));
  return {
    plot,
    points,
    dayTicks: DAY_TICKS.filter((days) => days <= axisEnd).map((days) => ({
      days,
      x: placeDays(days, axisEnd, plot),
    })),
    closenessLines: CLOSENESS_LINES.map((closeness) => ({
      closeness,
      y: placeCloseness(closeness, floor, plot),
    })),
    thresholdX: placeDays(NEGLECT_THRESHOLD_DAYS, axisEnd, plot),
  };
}

export function selectCallList<Person extends ReconnectPerson>(
  people: readonly Person[],
): Person[] {
  return people
    .filter((person) => person.silentDays >= NEGLECT_THRESHOLD_DAYS)
    .toSorted(
      (left, right) =>
        (right.closeness ?? -1) - (left.closeness ?? -1) || right.silentDays - left.silentDays,
    );
}
