import { stackValues } from './chart-stack.utils';
import {
  centerBaseline,
  cutText,
  hasRoomForNames,
  measureText,
  measureWidest,
} from './chart-labels.utils';
import { listShownRows } from './shown-rows.utils';
import type {
  ChartSeries,
  ChartWriting,
  PlacedBar,
  PlacedText,
  SeriesPlot,
} from './chart-drawing.types';

const HALF = 0.5;
const TEXT_GAP = 8;
const SEGMENT_GAP = 2;
const THINNEST = 1;
const THICKEST = 26;
const BESIDE_ROW = { air: 4, tallest: 38, restAir: 4 };
const LOW_ROW = { air: 1, tallest: 38, restAir: 2 };
const ABOVE_ROW = { air: 13, tallest: 52, restAir: 4, gapUnderName: 4 };
const LOW_UNDER = 64;
const MOST_NAME_SHARE = 0.46;

export interface NamedBarsPlot extends SeriesPlot, ChartWriting {
  readonly seriesByPosition: readonly (readonly ChartSeries[])[];
}

interface NamedBarsLayout {
  readonly bars: readonly PlacedBar[];
  readonly texts: readonly PlacedText[];
}

interface RowsPlan {
  readonly shown: number;
  readonly height: number;
  readonly restHeight: number;
}

function planRows(
  { size, categories, labelSize }: NamedBarsPlot,
  { air, tallest, restAir }: typeof BESIDE_ROW,
): RowsPlan {
  const { height } = size;
  const count = categories.length;
  const shortest = labelSize + air;
  const restHeight = labelSize + restAir;
  const fitting = Math.floor(height / shortest);
  const fittingOverRest = Math.floor((height - restHeight) / shortest);
  const isRestWritten = count > fitting && hasRoomForNames(size);
  const shown = Math.min(count, isRestWritten ? fittingOverRest : Math.max(1, fitting));
  const room = height - (isRestWritten ? restHeight : 0);
  return { shown, height: Math.min(tallest, room / shown), restHeight: height - room };
}

function listFilledRows(
  { categories }: NamedBarsPlot,
  series: readonly ChartSeries[],
  shown: number,
): readonly number[] {
  return listShownRows(
    categories.map((_, index) => stackValues(series, index).total > 0),
    shown,
  );
}

// @FollowsBlueprint utils-geometry
export function layoutNamedBars(plot: NamedBarsPlot): NamedBarsLayout {
  const { size, categories, series, seriesByPosition, top, labelSize, writeValue, writeRest } =
    plot;
  const isLow = size.height < LOW_UNDER;
  const besideRows = planRows(plot, isLow ? LOW_ROW : BESIDE_ROW);
  const everShown = new Set(
    [series, ...seriesByPosition].flatMap((one) => listFilledRows(plot, one, besideRows.shown)),
  );
  const widestName = measureWidest(
    categories.flatMap(({ names }, index) => (everShown.has(index) ? names : [])),
    labelSize,
  );
  const mostNameWidth = size.width * MOST_NAME_SHARE;
  const isBeside = isLow || widestName <= mostNameWidth;
  const nameWidth = Math.min(widestName, mostNameWidth);
  const rows = isBeside ? besideRows : planRows(plot, ABOVE_ROW);
  const barsLeft = isBeside ? nameWidth + TEXT_GAP : 0;
  const valueRoom = measureText(writeValue(top), labelSize) + labelSize;
  const longest = isBeside ? size.width - barsLeft - valueRoom : size.width;
  const nameRoom = isBeside ? nameWidth : size.width - valueRoom;
  const barsAbove = isBeside ? 0 : labelSize + ABOVE_ROW.gapUnderName;
  const thickness = Math.min(THICKEST, rows.height - barsAbove - BESIDE_ROW.air);
  const firstTop = (size.height - rows.height * rows.shown - rows.restHeight) * HALF;
  const placed = listFilledRows(plot, series, rows.shown).flatMap((index, slot) =>
    categories.slice(index, index + 1).map(({ key, names: [name = ''] }) => {
      const rowTop = firstTop + rows.height * slot;
      const barTop = isBeside ? rowTop + (rows.height - thickness) * HALF : rowTop + barsAbove;
      const textBaseline = isBeside
        ? centerBaseline(rowTop + rows.height * HALF, labelSize)
        : rowTop + labelSize;
      const { segments, total, isCounted } = stackValues(series, index);
      let end = barsLeft;
      const bars = segments.map((segment, rank): PlacedBar => {
        const start = end + (rank === 0 ? 0 : SEGMENT_GAP);
        const reach = barsLeft + (longest * segment.to) / Math.max(1, top);
        const width = Math.max(THINNEST, reach - start);
        end = start + width;
        return {
          key: `${key} ${segment.key}`,
          color: segment.color,
          x: start,
          y: barTop,
          width,
          height: thickness,
        };
      });
      const nameText: PlacedText = {
        key: `name ${key}`,
        text: cutText(name, nameRoom, labelSize),
        x: 0,
        y: textBaseline,
        anchor: 'start',
        tone: 'name',
      };
      const valueText: PlacedText = {
        key: `value ${key}`,
        text: writeValue(total),
        x: isBeside ? end + TEXT_GAP * HALF : size.width,
        y: textBaseline,
        anchor: isBeside ? 'start' : 'end',
        tone: 'value',
      };
      return { bars, texts: isCounted ? [nameText, valueText] : [nameText] };
    }),
  );
  const hidden = categories.length - rows.shown;
  const rest: PlacedText = {
    key: 'rest',
    text: writeRest(hidden),
    x: 0,
    y: firstTop + rows.height * rows.shown + labelSize,
    anchor: 'start',
    tone: 'name',
  };
  return {
    bars: placed.flatMap(({ bars }) => bars),
    texts: [...placed.flatMap(({ texts }) => texts), ...(rows.restHeight === 0 ? [] : [rest])],
  };
}
