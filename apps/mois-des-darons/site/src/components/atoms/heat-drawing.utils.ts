import { type HeatStep, selectHeatStep } from '../../lib/heat-step.core';
import {
  type ColumnNames,
  measureAxis,
  planAxisNames,
  planColumnNames,
  spreadApart,
} from './axis-names.utils';
import type { CrossingPlot, PlacedText } from './chart-drawing.types';
import { centerBaseline, measureText } from './chart-labels.utils';
import { type HeatKeyLayout, placeHeatKey } from './heat-key.utils';

const HALF = 0.5;
const MOST_LINES = 2;
const TEXT_GAP = 6;
const LINE_GAP = 4;
const DESCENT = 3;
const CELL_GAP = 2;
const CAPITAL_SHARE = 0.8;
const MOST_GAP_SHARE = 0.2;
const TALLEST_ROW = 72;
const MOST_ROW_NAMES_SHARE = 0.3;
const TWO_LINES_FROM = 150;

interface PlacedCell {
  readonly key: string;
  readonly heatStep: HeatStep;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface PlacedTick {
  readonly key: string;
  readonly x: number;
  readonly from: number;
  readonly to: number;
}

interface HeatLayout {
  readonly cells: readonly PlacedCell[];
  readonly texts: readonly PlacedText[];
  readonly ticks: readonly PlacedTick[];
  readonly heatKey: HeatKeyLayout | null;
}

interface HeatPlan {
  readonly left: number;
  readonly columns: ColumnNames;
  readonly rows: ReturnType<typeof planAxisNames>;
  readonly band: number;
  readonly rowHeight: number;
  readonly floor: number;
  readonly namesBaseline: number;
  readonly lastBaseline: number;
  readonly isValued: boolean;
  readonly isRestWritten: boolean;
}

function planHeat(plot: CrossingPlot, left: number): HeatPlan {
  const { size, labelSize, top, writeValue } = plot;
  const line = labelSize + LINE_GAP;
  const columns = planColumnNames(plot.columns, {
    width: size.width - left,
    mostLines: size.height < TWO_LINES_FROM ? 1 : MOST_LINES,
    labelSize,
  });
  const textLines = columns.lines + (columns.hidden === 0 ? 0 : 1);
  const room = size.height - textLines * line - DESCENT;
  const rows = planAxisNames(plot.rows, {
    capacity: room / line,
    room: left - TEXT_GAP,
    labelSize,
  });
  const canWriteRest = room >= line + labelSize;
  const isRestWritten = rows.hidden > 0 && canWriteRest;
  const restHeight = isRestWritten ? line : 0;
  const rowHeight = Math.min(TALLEST_ROW, (room - restHeight) / rows.shown);
  const band = (size.width - left) / columns.shown;
  const valueWidth = measureText(writeValue(top), labelSize) + TEXT_GAP;
  const floor = (room - restHeight + rowHeight * rows.shown) * HALF;
  return {
    left,
    columns,
    rows,
    band,
    rowHeight,
    floor,
    namesBaseline: floor + restHeight + labelSize + DESCENT,
    lastBaseline: floor + restHeight + labelSize + DESCENT + line * (textLines - 1),
    isValued: valueWidth <= band && rowHeight >= line + CELL_GAP,
    isRestWritten,
  };
}

function shrinkCell(side: number): number {
  return side - Math.min(CELL_GAP, side * MOST_GAP_SHARE);
}

const DARK_STEPS = new Set<HeatStep>(['strong', 'darkest']);

function placeCells(
  { values, top, labelSize, writeValue }: CrossingPlot,
  { left, columns, rows, band, rowHeight, floor, isValued }: HeatPlan,
): Pick<HeatLayout, 'cells' | 'texts'> {
  const ceiling = floor - rowHeight * rows.shown;
  const width = shrinkCell(band);
  const height = shrinkCell(rowHeight);
  const placed = values.slice(0, rows.shown).flatMap((row, rowIndex) =>
    row.slice(0, columns.shown).flatMap((value, columnIndex) => {
      if (value === null) return [];
      const key = `${rowIndex} ${columnIndex}`;
      const heatStep = selectHeatStep(value, top);
      const cell = {
        key,
        heatStep,
        x: left + band * columnIndex,
        y: ceiling + rowHeight * rowIndex,
        width,
        height,
      };
      const text: PlacedText = {
        key: `value ${key}`,
        text: writeValue(value),
        x: cell.x + width * HALF,
        y: centerBaseline(cell.y + height * HALF, labelSize),
        anchor: 'middle',
        tone: DARK_STEPS.has(heatStep) ? 'on-dark' : 'value',
      };
      const isWritten = isValued && value > 0;
      return [{ cell, texts: isWritten ? [text] : [] }];
    }),
  );
  return { cells: placed.map(({ cell }) => cell), texts: placed.flatMap(({ texts }) => texts) };
}

function placeRowNames(
  { labelSize, writeRest }: CrossingPlot,
  { left, rows, rowHeight, floor, isRestWritten }: HeatPlan,
): readonly PlacedText[] {
  const ceiling = floor - rowHeight * rows.shown;
  const names = rows.names.map(({ key, index, text }): PlacedText => ({
    key: `row ${key}`,
    text,
    x: left - TEXT_GAP,
    y: Math.max(
      labelSize * CAPITAL_SHARE,
      centerBaseline(ceiling + rowHeight * (index + HALF), labelSize),
    ),
    anchor: 'end',
    tone: 'name',
  }));
  if (!isRestWritten) return names;
  const rest: PlacedText = {
    key: 'rest of rows',
    text: writeRest(rows.hidden),
    x: 0,
    y: floor + labelSize,
    anchor: 'start',
    tone: 'name',
  };
  return [...names, rest];
}

function placeColumnNames(
  { size, labelSize, writeRest }: CrossingPlot,
  { left, columns, band, floor, namesBaseline, lastBaseline }: HeatPlan,
  freeFrom: number,
): Pick<HeatLayout, 'texts' | 'ticks'> {
  const line = labelSize + LINE_GAP;
  const lines = Array.from({ length: columns.lines }, (_, lineIndex) => {
    const names = columns.names.filter((_name, position) => position % columns.lines === lineIndex);
    const placed = spreadApart(
      names.map(({ key, index, text }) => ({
        key,
        text,
        middle: left + band * (index + HALF),
        center: left + band * (index + HALF),
        room: measureText(text, labelSize) + TEXT_GAP,
      })),
      { from: freeFrom - TEXT_GAP * HALF, to: size.width + TEXT_GAP * HALF },
    );
    const baseline = namesBaseline + line * lineIndex;
    return placed.map(({ key, text, middle, center }) => ({
      text: {
        key: `column ${key}`,
        text,
        x: center,
        y: baseline,
        anchor: 'middle',
        tone: 'name',
      } satisfies PlacedText,
      ticks: lineIndex === 0 ? [] : [{ key, x: middle, from: floor, to: baseline - labelSize }],
    }));
  }).flat();
  const rest: PlacedText = {
    key: 'rest of columns',
    text: writeRest(columns.hidden),
    x: size.width,
    y: lastBaseline,
    anchor: 'end',
    tone: 'name',
  };
  return {
    texts: [...lines.map(({ text }) => text), ...(columns.hidden === 0 ? [] : [rest])],
    ticks: lines.flatMap(({ ticks }) => ticks),
  };
}

// @FollowsBlueprint utils-geometry
export function layoutHeat(plot: CrossingPlot): HeatLayout {
  const { size, labelSize } = plot;
  const namesRoom = size.width * MOST_ROW_NAMES_SHARE;
  const namesWidth = measureAxis(plot.rows, namesRoom, labelSize) + TEXT_GAP;
  const { width: keyWidth } = placeHeatKey(plot, 0);
  const valued = planHeat(plot, namesWidth);
  const plan = valued.isValued ? valued : planHeat(plot, Math.max(namesWidth, keyWidth + TEXT_GAP));
  const { cells, texts } = placeCells(plot, plan);
  const { hidden } = plan.columns;
  const restWidth = hidden === 0 ? 0 : measureText(plot.writeRest(hidden), labelSize) + TEXT_GAP;
  const hasKey = !valued.isValued && keyWidth + restWidth <= size.width;
  const columnNames = placeColumnNames(plot, plan, valued.isValued ? 0 : plan.left);
  return {
    cells,
    ticks: columnNames.ticks,
    heatKey: hasKey ? placeHeatKey(plot, plan.lastBaseline) : null,
    texts: [...texts, ...placeRowNames(plot, plan), ...columnNames.texts],
  };
}
