import { type HeatStep, selectHeatStep } from '../../lib/heat-step.core';
import { spreadApart } from './axis-names.utils';
import type { CrossingPlot, PlacedText } from './chart-drawing.types';
import { centerBaseline, measureText } from './chart-labels.utils';
import type { HeatKeyLayout } from './heat-key.utils';
import {
  CAPITAL_SHARE,
  CELL_GAP,
  DESCENT,
  type HeatPlan,
  LINE_GAP,
  planHeat,
  TEXT_GAP,
} from './heat-plan.utils';
import { bringFilledForward } from './shown-rows.utils';

const HALF = 0.5;
const MOST_GAP_SHARE = 0.2;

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
  { size, labelSize, writeRest }: CrossingPlot,
  { left, rows, rowHeight, floor, restBaseline, isRowRestWritten }: HeatPlan,
): readonly PlacedText[] {
  const ceiling = floor - rowHeight * rows.shown;
  const names = rows.names.map(({ key, index, text }): PlacedText => ({
    key: `row ${key}`,
    text,
    x: left - TEXT_GAP,
    y: Math.max(
      labelSize * CAPITAL_SHARE,
      Math.min(
        size.height - DESCENT,
        centerBaseline(ceiling + rowHeight * (index + HALF), labelSize),
      ),
    ),
    anchor: 'end',
    tone: 'name',
  }));
  if (!isRowRestWritten) return names;
  const rest: PlacedText = {
    key: 'rest of rows',
    text: writeRest(rows.hidden),
    x: 0,
    y: restBaseline,
    anchor: 'start',
    tone: 'name',
  };
  return [...names, rest];
}

function placeColumnNames(
  { size, labelSize, writeRest }: CrossingPlot,
  plan: HeatPlan,
  freeFrom: number,
): Pick<HeatLayout, 'texts' | 'ticks'> {
  const { left, right, columns, band, floor, namesBaseline, lastBaseline } = plan;
  if (!plan.hasColumnNames) return { texts: [], ticks: [] };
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
      { from: freeFrom - TEXT_GAP * HALF, to: right + TEXT_GAP * HALF },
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
export function layoutHeat(wholePlot: CrossingPlot): HeatLayout {
  const { rows, columns } = planHeat(wholePlot).plan;
  const plot = bringFilledForward(wholePlot, { rows: rows.shown, columns: columns.shown });
  const { plan, freeFrom, heatKey } = planHeat(plot);
  const { cells, texts } = placeCells(plot, plan);
  const columnNames = placeColumnNames(plot, plan, freeFrom);
  return {
    cells,
    ticks: columnNames.ticks,
    heatKey,
    texts: [...texts, ...placeRowNames(plot, plan), ...columnNames.texts],
  };
}
