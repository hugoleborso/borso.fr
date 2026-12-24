import { type ColumnNames, measureAxis, planAxisNames, planColumnNames } from './axis-names.utils';
import type { CrossingPlot } from './chart-drawing.types';
import { centerBaseline, hasRoomForNames, measureText } from './chart-labels.utils';
import {
  type HeatKeyLayout,
  measureUprightHeatKey,
  placeHeatKey,
  placeUprightHeatKey,
} from './heat-key.utils';

export const TEXT_GAP = 6;
export const LINE_GAP = 4;
export const DESCENT = 3;
export const CELL_GAP = 2;
export const CAPITAL_SHARE = 0.8;
const HALF = 0.5;
const MOST_LINES = 2;
const TALLEST_ROW = 72;
const MOST_ROW_NAMES_SHARE = 0.3;
const LOW_UNDER = 150;
const LOW_FROM_WIDTH = 240;
const SIDE_GAP = 8;

export interface HeatPlan {
  readonly left: number;
  readonly right: number;
  readonly columns: ColumnNames;
  readonly rows: ReturnType<typeof planAxisNames>;
  readonly band: number;
  readonly rowHeight: number;
  readonly floor: number;
  readonly namesBaseline: number;
  readonly lastBaseline: number;
  readonly restBaseline: number;
  readonly isValued: boolean;
  readonly hasColumnNames: boolean;
  readonly isRowRestWritten: boolean;
}

interface Sides {
  readonly left: number;
  readonly right: number;
}

function hasRoomForValues(plot: CrossingPlot, band: number, rowHeight: number): boolean {
  const { labelSize, top, writeValue } = plot;
  const valueWidth = measureText(writeValue(top), labelSize) + TEXT_GAP;
  return valueWidth <= band && rowHeight >= labelSize + LINE_GAP + CELL_GAP;
}

function planRoomyHeat(plot: CrossingPlot, left: number): HeatPlan {
  const { size, labelSize } = plot;
  const line = labelSize + LINE_GAP;
  const columns = planColumnNames(plot.columns, {
    width: size.width - left,
    mostLines: size.height < LOW_UNDER ? 1 : MOST_LINES,
    labelSize,
  });
  const textLines = columns.lines + (columns.hidden === 0 ? 0 : 1);
  const room = size.height - textLines * line - DESCENT;
  const rows = planAxisNames(plot.rows, {
    capacity: room / line,
    room: left - TEXT_GAP,
    labelSize,
  });
  const restHeight = rows.hidden === 0 ? 0 : line;
  const rowHeight = Math.min(TALLEST_ROW, (room - restHeight) / rows.shown);
  const band = (size.width - left) / columns.shown;
  const floor = (room - restHeight + rowHeight * rows.shown) * HALF;
  const namesBaseline = floor + restHeight + labelSize + DESCENT;
  return {
    left,
    right: size.width,
    columns,
    rows,
    band,
    rowHeight,
    floor,
    namesBaseline,
    lastBaseline: namesBaseline + line * (textLines - 1),
    restBaseline: floor + labelSize,
    isValued: hasRoomForValues(plot, band, rowHeight),
    hasColumnNames: true,
    isRowRestWritten: rows.hidden > 0,
  };
}

interface LowRows {
  readonly room: number;
  readonly shown: number;
  readonly hidden: number;
  readonly hasColumnNames: boolean;
}

function countLowRows({ size, labelSize, rows }: CrossingPlot): LowRows {
  const { categories, isOrdered } = rows;
  const hasColumnNames = hasRoomForNames(size);
  const room = size.height - (hasColumnNames ? labelSize + DESCENT : 0);
  const fitting = Math.max(1, Math.floor(room / labelSize));
  const shown = isOrdered ? categories.length : Math.min(categories.length, fitting);
  return { room, shown, hidden: categories.length - shown, hasColumnNames };
}

function planLowHeat(plot: CrossingPlot, { left, right }: Sides): HeatPlan {
  const { labelSize } = plot;
  const { room, shown, hidden, hasColumnNames } = countLowRows(plot);
  const columns = planColumnNames(plot.columns, { width: right - left, mostLines: 1, labelSize });
  const { categories, isOrdered } = plot.rows;
  const rowHeight = Math.min(TALLEST_ROW, room / shown);
  const pushedDown = labelSize * CAPITAL_SHARE - centerBaseline(rowHeight * HALF, labelSize);
  const namesFitting = isOrdered ? room / (labelSize + Math.max(0, pushedDown)) : shown;
  const rows = {
    ...planAxisNames(
      { categories: categories.slice(0, shown), isOrdered },
      { capacity: namesFitting, room: left - TEXT_GAP, labelSize },
    ),
    hidden,
  };
  const band = (right - left) / columns.shown;
  const floor = (room + rowHeight * shown) * HALF;
  const namesBaseline = floor + labelSize;
  return {
    left,
    right,
    columns,
    rows,
    band,
    rowHeight,
    floor,
    namesBaseline,
    lastBaseline: namesBaseline,
    restBaseline: namesBaseline,
    isValued: hasRoomForValues(plot, band, rowHeight),
    hasColumnNames,
    isRowRestWritten: hasColumnNames && hidden > 0,
  };
}

interface PlannedHeat {
  readonly plan: HeatPlan;
  readonly freeFrom: number;
  readonly heatKey: HeatKeyLayout | null;
}

function fitRoomyHeat(plot: CrossingPlot, namesWidth: number): PlannedHeat {
  const { size, labelSize, writeRest } = plot;
  const valued = planRoomyHeat(plot, namesWidth);
  if (valued.isValued) return { plan: valued, freeFrom: 0, heatKey: null };
  const { width: keyWidth } = placeHeatKey(plot, 0);
  const plan = planRoomyHeat(plot, Math.max(namesWidth, keyWidth + TEXT_GAP));
  const { hidden } = plan.columns;
  const restWidth = hidden === 0 ? 0 : measureText(writeRest(hidden), labelSize) + TEXT_GAP;
  const hasKey = keyWidth + restWidth <= size.width;
  return {
    plan,
    freeFrom: plan.left,
    heatKey: hasKey ? placeHeatKey(plot, plan.lastBaseline) : null,
  };
}

function fitLowHeat(plot: CrossingPlot, namesWidth: number): PlannedHeat {
  const { size, labelSize, writeRest } = plot;
  const { width } = size;
  const { hidden: hiddenRows, hasColumnNames } = countLowRows(plot);
  const measureRest = (hidden: number): number =>
    hasColumnNames && hidden > 0 ? measureText(writeRest(hidden), labelSize) : 0;
  const left = Math.max(namesWidth, measureRest(hiddenRows) + TEXT_GAP);
  const planBetween = (keyRoom: number): HeatPlan => {
    const beside = planLowHeat(plot, { left, right: width - keyRoom });
    const restRoom = measureRest(beside.columns.hidden);
    if (restRoom === 0) return beside;
    return planLowHeat(plot, { left, right: width - Math.max(keyRoom, restRoom + SIDE_GAP) });
  };
  const valued = planBetween(0);
  if (valued.isValued) return { plan: valued, freeFrom: valued.left, heatKey: null };
  const plan = planBetween(measureUprightHeatKey(plot) + SIDE_GAP);
  const height = plan.rowHeight * plan.rows.shown;
  const place = { x: plan.right + SIDE_GAP, y: plan.floor - height, height };
  return { plan, freeFrom: plan.left, heatKey: placeUprightHeatKey(plot, place) };
}

// @FollowsBlueprint utils-geometry
export function planHeat(plot: CrossingPlot): PlannedHeat {
  const { size, labelSize } = plot;
  const namesWidth =
    measureAxis(plot.rows, size.width * MOST_ROW_NAMES_SHARE, labelSize) + TEXT_GAP;
  const roomy = fitRoomyHeat(plot, namesWidth);
  const isNarrow = size.width < LOW_FROM_WIDTH && roomy.plan.rowHeight >= labelSize;
  if (size.height >= LOW_UNDER || isNarrow) return roomy;
  const { rows, columns } = roomy.plan;
  const isWhole = rows.names.length === plot.rows.categories.length && columns.hidden === 0;
  return isWhole && hasRoomForNames(size) ? roomy : fitLowHeat(plot, namesWidth);
}
