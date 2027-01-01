import type { ElementSize } from '../../lib/element-size.core';
import { type HeatStep, selectHeatStep } from '../../lib/heat-step.core';
import { type AxisNames, measureAxis, planAxisNames, spreadApart } from './axis-names.utils';
import type { CrossingPlot, PlacedText } from './chart-drawing.types';
import { centerBaseline, measureWidest } from './chart-labels.utils';
import { type HeatKeyLayout, placeHeatKey } from './heat-key.utils';
import { bringFilledForward } from './shown-rows.utils';

const HALF = 0.5;
const FULL_TURN = 360;
const HALF_TURN = 180;
const QUARTER_TURN = 90;
const TILT = 0.5;
const UPRIGHT = Math.sqrt(1 - TILT * TILT);
const LINE_GAP = 3;
const KEY_GAP = 6;
const NAME_GAP = 5;
const LEADER_GAP = 10;
const MOST_NAME_SHARE = 0.24;
const MOST_FLOOR_SHARE = 0.62;
const TALLEST_BAR_SHARE = 0.9;
const BAR_INSET = 0.14;
const KEY_FROM = 64;
const DIAGONAL = Math.SQRT2;

interface Spot {
  readonly x: number;
  readonly y: number;
}

interface PlacedBar3d {
  readonly key: string;
  readonly heatStep: HeatStep;
  readonly top: string;
  readonly columnFace: string;
  readonly rowFace: string;
}

interface Bars3dLayout {
  readonly floor: string;
  readonly grid: readonly string[];
  readonly leaders: readonly { readonly key: string; readonly path: string }[];
  readonly bars: readonly PlacedBar3d[];
  readonly texts: readonly PlacedText[];
  readonly heatKey: HeatKeyLayout | null;
}

interface Bars3dPlot extends CrossingPlot {
  readonly angle: number;
}

interface Counts {
  readonly columns: number;
  readonly rows: number;
}

type Facing = 1 | -1;

interface View {
  readonly project: (column: number, row: number, share: number) => Spot;
  readonly facing: { readonly column: Facing; readonly row: Facing };
}

export function wrapAngle(angle: number): number {
  return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

function placeView(
  room: ElementSize,
  { columns, rows }: Counts,
  offset: Spot,
  angle: number,
): View {
  const turn = (angle * Math.PI) / HALF_TURN;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const side = Math.min(
    room.width / DIAGONAL,
    (room.height * MOST_FLOOR_SHARE) / (DIAGONAL * TILT),
  );
  const floorHeight = side * DIAGONAL * TILT;
  const tallest = Math.min(side * TALLEST_BAR_SHARE, (room.height - floorHeight) / UPRIGHT);
  const middle = {
    x: offset.x + room.width * HALF,
    y: offset.y + (room.height + tallest * UPRIGHT) * HALF,
  };
  return {
    facing: {
      column: angle < HALF_TURN ? 1 : -1,
      row: Math.abs(angle - HALF_TURN) > QUARTER_TURN ? 1 : -1,
    },
    project: (column, row, share) => {
      const across = (column / columns - HALF) * side;
      const away = (row / rows - HALF) * side;
      return {
        x: middle.x + across * cosine - away * sine,
        y: middle.y + (across * sine + away * cosine) * TILT - share * tallest * UPRIGHT,
      };
    },
  };
}

function tracePath(spots: readonly Spot[]): string {
  return `M${spots.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
}

function sortBackToFront<Item>(items: readonly Item[], facing: Facing): readonly Item[] {
  return facing === 1 ? items : [...items].reverse();
}

function listBackToFront(count: number, facing: Facing): readonly number[] {
  return sortBackToFront(
    Array.from({ length: count }, (_, index) => index),
    facing,
  );
}

function placeBars(
  { values, top }: CrossingPlot,
  { columns, rows }: Counts,
  { project, facing }: View,
): readonly PlacedBar3d[] {
  return listBackToFront(rows, facing.row).flatMap((row) =>
    listBackToFront(columns, facing.column).flatMap((column) => {
      const value = values[row]?.[column] ?? 0;
      if (value <= 0) return [];
      const share = value / Math.max(1, top);
      const near = { column: column + BAR_INSET, row: row + BAR_INSET };
      const far = { column: column + 1 - BAR_INSET, row: row + 1 - BAR_INSET };
      const shownColumn = facing.column === 1 ? far.column : near.column;
      const shownRow = facing.row === 1 ? far.row : near.row;
      return [
        {
          key: `${row} ${column}`,
          heatStep: selectHeatStep(value, top),
          top: tracePath([
            project(near.column, near.row, share),
            project(far.column, near.row, share),
            project(far.column, far.row, share),
            project(near.column, far.row, share),
          ]),
          columnFace: tracePath([
            project(shownColumn, near.row, 0),
            project(shownColumn, far.row, 0),
            project(shownColumn, far.row, share),
            project(shownColumn, near.row, share),
          ]),
          rowFace: tracePath([
            project(near.column, shownRow, 0),
            project(far.column, shownRow, 0),
            project(far.column, shownRow, share),
            project(near.column, shownRow, share),
          ]),
        },
      ];
    }),
  );
}

interface SideNames {
  readonly axis: 'column' | 'row';
  readonly planned: AxisNames;
  readonly facing: Facing;
  readonly placeEdge: (index: number) => Spot;
  readonly isLeft: boolean;
  readonly namesWidth: number;
  readonly ceiling: number;
}

function placeSideNames(
  { size, labelSize, writeRest }: CrossingPlot,
  { axis, planned, facing, placeEdge, isLeft, namesWidth, ceiling }: SideNames,
): Pick<Bars3dLayout, 'texts' | 'leaders'> {
  const { names, hidden } = planned;
  const line = labelSize + LINE_GAP;
  const wanted = sortBackToFront(names, facing).map(({ key, index, text }) => {
    const edge = placeEdge(index);
    return { key: `${axis} ${key}`, text, edges: [edge], center: edge.y, room: line };
  });
  const rest = {
    key: `${axis} rest`,
    text: writeRest(hidden),
    edges: [],
    center: ceiling,
    room: line,
  };
  const placed = spreadApart(hidden === 0 ? wanted : [...wanted, rest], {
    from: ceiling,
    to: size.height,
  });
  const textX = isLeft ? namesWidth : size.width - namesWidth;
  const leaderX = isLeft ? textX + NAME_GAP : textX - NAME_GAP;
  return {
    texts: placed.map(({ key, text, center }) => ({
      key,
      text,
      x: textX,
      y: centerBaseline(center, labelSize),
      anchor: isLeft ? 'end' : 'start',
      tone: 'name',
    })),
    leaders: placed.flatMap(({ key, edges, center }) =>
      edges.map((edge) => ({ key, path: tracePath([{ x: leaderX, y: center }, edge]) })),
    ),
  };
}

// @FollowsBlueprint utils-geometry
export function layoutBars3d(wholePlot: Bars3dPlot): Bars3dLayout {
  const { size, labelSize, writeRest } = wholePlot;
  const hasKey = size.height >= KEY_FROM;
  const ceiling = hasKey ? labelSize + KEY_GAP : 0;
  const mostRoom = size.width * MOST_NAME_SHARE;
  const limits = {
    capacity: (size.height - ceiling) / (labelSize + LINE_GAP),
    room: mostRoom,
    labelSize,
  };
  const plot = bringFilledForward(wholePlot, {
    columns: planAxisNames(wholePlot.columns, limits).shown,
    rows: planAxisNames(wholePlot.rows, limits).shown,
  });
  const columns = planAxisNames(plot.columns, limits);
  const rows = planAxisNames(plot.rows, limits);
  const restTexts = [columns, rows].flatMap(({ hidden }) =>
    hidden === 0 ? [] : [writeRest(hidden)],
  );
  const namesWidth = Math.max(
    measureAxis(plot.columns, mostRoom, labelSize),
    measureAxis(plot.rows, mostRoom, labelSize),
    measureWidest(restTexts, labelSize),
  );
  const margin = namesWidth + NAME_GAP + LEADER_GAP;
  const counts = { columns: columns.shown, rows: rows.shown };
  const view = placeView(
    { width: size.width - margin - margin, height: size.height - ceiling - LINE_GAP },
    counts,
    { x: margin, y: ceiling },
    plot.angle,
  );
  const { project, facing } = view;
  const frontRow = facing.row === 1 ? counts.rows : 0;
  const frontColumn = facing.column === 1 ? counts.columns : 0;
  const areColumnsLeft = facing.row === facing.column;
  const columnNames = placeSideNames(plot, {
    axis: 'column',
    planned: columns,
    facing: facing.column,
    placeEdge: (index) => project(index + HALF, frontRow, 0),
    isLeft: areColumnsLeft,
    namesWidth,
    ceiling,
  });
  const rowNames = placeSideNames(plot, {
    axis: 'row',
    planned: rows,
    facing: facing.row,
    placeEdge: (index) => project(frontColumn, index + HALF, 0),
    isLeft: !areColumnsLeft,
    namesWidth,
    ceiling,
  });
  return {
    floor: tracePath([
      project(0, 0, 0),
      project(counts.columns, 0, 0),
      project(counts.columns, counts.rows, 0),
      project(0, counts.rows, 0),
    ]),
    grid: [
      ...Array.from({ length: counts.columns + 1 }, (_, index) =>
        tracePath([project(index, 0, 0), project(index, counts.rows, 0)]),
      ),
      ...Array.from({ length: counts.rows + 1 }, (_, index) =>
        tracePath([project(0, index, 0), project(counts.columns, index, 0)]),
      ),
    ],
    leaders: [...columnNames.leaders, ...rowNames.leaders],
    bars: placeBars(plot, counts, view),
    texts: [...columnNames.texts, ...rowNames.texts],
    heatKey: hasKey ? placeHeatKey(plot, labelSize) : null,
  };
}
