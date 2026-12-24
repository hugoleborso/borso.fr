import type { ElementSize } from '../../lib/element-size.core';
import type { SeriesColor } from '../../lib/series-color.types';
import { hasRoomForNames, measureText, measureWidest } from './chart-labels.utils';

export interface LegendEntry {
  readonly key: string;
  readonly name: string;
  readonly color: SeriesColor;
  readonly value: string | null;
  readonly nameCount: number;
}

export interface LegendRequest {
  readonly entries: readonly LegendEntry[];
  readonly entriesByPosition: readonly (readonly LegendEntry[])[];
  readonly shape: 'wide' | 'round';
  readonly writeRest: (count: number) => string;
}

export interface LegendLayout {
  readonly placement: 'beside' | 'under';
  readonly plot: ElementSize;
  readonly legend: ElementSize;
  readonly columns: number;
  readonly rows: number;
  readonly lineHeight: number;
  readonly shown: readonly LegendEntry[];
  readonly restCount: number;
}

const LINE_GAP = 5;
const COLUMN_GAP = 12;
const PLOT_GAP = 10;
const HALF = 0.5;
const SHORTEST_NAME_SHARE = 6;
const SWATCH_ROOM = 18;
const VALUE_GAP = 17;
const ROOM_BY_SHAPE = {
  wide: { besideFromAspect: 1.8, most: { width: 0.42, height: 0.36 } },
  round: { besideFromAspect: 1.25, most: { width: 0.55, height: 0.5 } },
} as const;

function countNames(entries: readonly LegendEntry[]): number {
  return entries.reduce((count, { nameCount }) => count + nameCount, 0);
}

function countDrawn(entries: readonly LegendEntry[]): number {
  return entries.filter(({ nameCount }) => nameCount > 0).length;
}

function composeNoLegend(plot: ElementSize): LegendLayout {
  return {
    placement: 'beside',
    plot,
    legend: { width: 0, height: 0 },
    columns: 0,
    rows: 0,
    lineHeight: 0,
    shown: [],
    restCount: 0,
  };
}

export function hasLegend({ columns }: LegendLayout): boolean {
  return columns > 0;
}

// @FollowsBlueprint utils-geometry
export function layoutLegend(
  size: ElementSize,
  { entries, entriesByPosition, shape, writeRest }: LegendRequest,
  labelSize: number,
): LegendLayout {
  if (entries.length === 0) return composeNoLegend(size);
  const lists = [entries, ...entriesByPosition];
  const { besideFromAspect, most } = ROOM_BY_SHAPE[shape];
  const isBeside = size.width > size.height * besideFromAspect;
  const line = labelSize + LINE_GAP;
  const room = isBeside
    ? {
        width: Math.max(
          size.width * most.width,
          shape === 'round' ? size.width - size.height - PLOT_GAP : 0,
        ),
        height: size.height,
      }
    : { width: size.width, height: Math.max(line, size.height * most.height) };
  const rowsFitting = Math.max(1, Math.floor(room.height / line));
  const shouldPair = !isBeside && entries.length > rowsFitting;
  const widestEntry = shouldPair ? (room.width - COLUMN_GAP) * HALF : room.width;
  const measureEntries = (measureName: (name: string) => number, isValueShown: boolean): number =>
    Math.max(
      ...lists
        .flat()
        .map(
          ({ name, value }) =>
            SWATCH_ROOM +
            measureName(name) +
            (value !== null && isValueShown ? VALUE_GAP + measureText(value, labelSize) : 0),
        ),
    );
  const measureName = (name: string): number => measureText(name, labelSize);
  const measureCutName = (name: string): number =>
    Math.min(measureName(name), SHORTEST_NAME_SHARE * labelSize);
  const areValuesShown = measureEntries(measureCutName, true) <= widestEntry;
  const restWidth =
    entries.length > rowsFitting
      ? measureWidest(
          lists.map((list) => writeRest(countNames(list))),
          labelSize,
        )
      : 0;
  const entryWidth = Math.min(
    widestEntry,
    Math.max(restWidth, measureEntries(measureName, areValuesShown)),
  );
  const columnsFitting = Math.max(
    1,
    Math.floor((room.width + COLUMN_GAP) / (entryWidth + COLUMN_GAP)),
  );
  const columns = isBeside
    ? Math.min(columnsFitting, Math.ceil(entries.length / rowsFitting))
    : Math.min(columnsFitting, entries.length);
  const rows = Math.min(rowsFitting, Math.ceil(entries.length / columns));
  const mostShown = rows * columns;
  const isLosingNames = lists.some((list) => countDrawn(list) > mostShown);
  if (isLosingNames && !hasRoomForNames(size)) return composeNoLegend(size);
  const drawn = entries.filter(({ nameCount }) => nameCount > 0);
  const isWhole = drawn.length <= rows * columns;
  const shownCount = isWhole ? drawn.length : rows * columns - 1;
  const legend = {
    width: isBeside ? columns * (entryWidth + COLUMN_GAP) - COLUMN_GAP : size.width,
    height: isBeside ? size.height : rows * line,
  };
  return {
    placement: isBeside ? 'beside' : 'under',
    legend,
    plot: isBeside
      ? { width: size.width - legend.width - PLOT_GAP, height: size.height }
      : { width: size.width, height: size.height - legend.height - PLOT_GAP },
    columns,
    rows: Math.min(rows, Math.ceil(drawn.length / columns)),
    lineHeight: line,
    shown: drawn
      .slice(0, shownCount)
      .map((entry) => ({ ...entry, value: areValuesShown ? entry.value : null })),
    restCount: countNames(drawn.slice(shownCount)),
  };
}
