import type { CrossingPlot } from './chart-drawing.types';

function listIndices(count: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => index);
}

// @FollowsBlueprint utils-pure-module
export function listShownRows(filledRows: readonly boolean[], shown: number): readonly number[] {
  const slots = listIndices(filledRows.length).slice(0, shown);
  const emptySlots = slots.filter((slot) => !filledRows[slot]);
  const waiting = listIndices(filledRows.length).filter((row) => row >= shown && filledRows[row]);
  const entering = waiting.slice(0, emptySlots.length);
  const freed = emptySlots.slice(emptySlots.length - entering.length);
  return slots.map((slot) => entering[freed.indexOf(slot)] ?? slot);
}

function bringForward<Item>(items: readonly Item[], shown: readonly number[]): readonly Item[] {
  return [
    ...shown.flatMap((index) => items.slice(index, index + 1)),
    ...items.filter((_, index) => !shown.includes(index)),
  ];
}

const isAboveNothing = (value: number | null | undefined): boolean => (value ?? 0) > 0;

export function bringFilledForward<Plot extends CrossingPlot>(
  plot: Plot,
  shown: { readonly columns: number; readonly rows: number },
): Plot {
  const { columns, rows, values } = plot;
  const shownColumns = listShownRows(
    columns.categories.map((_, column) => values.some((row) => isAboveNothing(row[column]))),
    shown.columns,
  );
  const shownRows = listShownRows(
    values.map((row) => shownColumns.some((column) => isAboveNothing(row[column]))),
    shown.rows,
  );
  return {
    ...plot,
    columns: { ...columns, categories: bringForward(columns.categories, shownColumns) },
    rows: { ...rows, categories: bringForward(rows.categories, shownRows) },
    values: bringForward(values, shownRows).map((row) => bringForward(row, shownColumns)),
  };
}
