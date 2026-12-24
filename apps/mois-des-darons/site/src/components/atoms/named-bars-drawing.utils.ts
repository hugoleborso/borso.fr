import { stackValues } from './chart-stack.utils';
import { centerBaseline, cutText, measureText, measureWidest } from './chart-labels.utils';
import type { ChartWriting, PlacedBar, PlacedText, SeriesPlot } from './chart-drawing.types';

const HALF = 0.5;
const TEXT_GAP = 8;
const SEGMENT_GAP = 2;
const THINNEST = 1;
const THICKEST = 26;
const BESIDE_ROW = { air: 4, tallest: 38 };
const ABOVE_ROW = { air: 13, tallest: 52, gapUnderName: 4 };
const MOST_NAME_SHARE = 0.46;

export interface NamedBarsPlot extends SeriesPlot, ChartWriting {}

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
  count: number,
  height: number,
  { shortest, tallest, labelSize }: { shortest: number; tallest: number; labelSize: number },
): RowsPlan {
  const fitting = Math.floor(height / shortest);
  if (count <= fitting) {
    return { shown: count, height: Math.min(tallest, height / count), restHeight: 0 };
  }
  const restHeight = labelSize + BESIDE_ROW.air;
  const shown = Math.max(1, Math.floor((height - restHeight) / shortest));
  return { shown, height: Math.min(tallest, (height - restHeight) / shown), restHeight };
}

// @FollowsBlueprint utils-geometry
export function layoutNamedBars(plot: NamedBarsPlot): NamedBarsLayout {
  const { size, categories, series, top, labelSize, writeValue, writeRest } = plot;
  const named = categories.map(({ key, names: [name = ''] }) => ({ key, name }));
  const besideRows = planRows(categories.length, size.height, {
    shortest: labelSize + BESIDE_ROW.air,
    tallest: BESIDE_ROW.tallest,
    labelSize,
  });
  const nameWidth = measureWidest(
    named.slice(0, besideRows.shown).map(({ name }) => name),
    labelSize,
  );
  const isBeside = nameWidth <= size.width * MOST_NAME_SHARE;
  const rows = isBeside
    ? besideRows
    : planRows(categories.length, size.height, {
        shortest: labelSize + ABOVE_ROW.air,
        tallest: ABOVE_ROW.tallest,
        labelSize,
      });
  const barsLeft = isBeside ? nameWidth + TEXT_GAP : 0;
  const valueRoom = measureText(writeValue(top), labelSize) + labelSize;
  const longest = isBeside ? size.width - barsLeft - valueRoom : size.width;
  const nameRoom = isBeside ? nameWidth : size.width - valueRoom;
  const barsAbove = isBeside ? 0 : labelSize + ABOVE_ROW.gapUnderName;
  const thickness = Math.min(THICKEST, rows.height - barsAbove - BESIDE_ROW.air);
  const firstTop = (size.height - rows.height * rows.shown - rows.restHeight) * HALF;
  const placed = named.slice(0, rows.shown).map(({ key, name }, index) => {
    const rowTop = firstTop + rows.height * index;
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
  });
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
    texts: [...placed.flatMap(({ texts }) => texts), ...(hidden === 0 ? [] : [rest])],
  };
}
