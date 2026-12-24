import type { PlacedText, SeriesPlot } from './chart-drawing.types';
import { centerBaseline, hasRoomForNames, measureWidest } from './chart-labels.utils';

const NAMES_GAP = 6;
const NAMES_LIFT = 2;
const HALF = 0.5;
const TEXT_GAP = 6;
const DECIMAL_BASE = 10;
const HALF_A_MAGNITUDE = 5;
const DOUBLE = 2;
const ROUND_STEPS = [1, DOUBLE, HALF_A_MAGNITUDE, DECIMAL_BASE];
const MOST_TICKS = 4;
const TICK_GAP = 20;

export interface ChartScale {
  readonly top: number;
  readonly ticks: readonly number[];
}

// @FollowsBlueprint utils-geometry
export function selectRoundScale(
  highest: number,
  room: number,
  tickGap: number = TICK_GAP,
): ChartScale {
  const top = Math.max(1, highest);
  const tickCount = Math.min(MOST_TICKS, Math.max(1, Math.floor(room / tickGap)));
  const smallestStep = Math.max(1, top / tickCount);
  const magnitude = DECIMAL_BASE ** Math.floor(Math.log10(smallestStep));
  const steps = ROUND_STEPS.map((round) => round * magnitude).filter((step) => step <= top);
  const step = steps.find((one) => one >= smallestStep) ?? Math.max(...steps);
  return {
    top,
    ticks: Array.from({ length: Math.floor(top / step) }, (_, index) => (index + 1) * step).slice(
      -tickCount,
    ),
  };
}

interface PlacedTick {
  readonly value: number;
  readonly y: number;
}

export interface ValuePlot {
  readonly namesBaseline: number | null;
  readonly left: number;
  readonly baseline: number;
  readonly ticks: readonly PlacedTick[];
  readonly tickTexts: readonly PlacedText[];
  readonly placeValue: (value: number) => number;
}

export type AxisPlot = Pick<SeriesPlot, 'size' | 'top' | 'labelSize' | 'writeValue'>;

export function placeBaselines(height: number, labelSize: number) {
  return { baseline: height - labelSize - NAMES_GAP, namesBaseline: height - NAMES_LIFT };
}

function placeBarePlot({ size, top }: AxisPlot, air: number): ValuePlot {
  const baseline = size.height - air;
  return {
    left: 0,
    baseline,
    namesBaseline: null,
    ticks: [],
    tickTexts: [],
    placeValue: (value) => baseline - (value / Math.max(1, top)) * (baseline - air),
  };
}

export function placeValueAxis(plot: AxisPlot, bareAir: number): ValuePlot {
  const { size, top, labelSize, writeValue } = plot;
  if (!hasRoomForNames(size)) return placeBarePlot(plot, bareAir);
  const { baseline, namesBaseline } = placeBaselines(size.height, labelSize);
  const ceiling = labelSize * HALF;
  const scale = selectRoundScale(top, baseline - ceiling);
  const left = measureWidest(scale.ticks.map(writeValue), labelSize) + TEXT_GAP;
  const placeValue = (value: number) => baseline - (value / scale.top) * (baseline - ceiling);
  const ticks = scale.ticks.map((value) => ({ value, y: placeValue(value) }));
  return {
    left,
    baseline,
    namesBaseline,
    ticks,
    placeValue,
    tickTexts: ticks.map(({ value, y }) => ({
      key: `tick ${value}`,
      text: writeValue(value),
      x: left - TEXT_GAP,
      y: centerBaseline(y, labelSize),
      anchor: 'end',
      tone: 'name',
    })),
  };
}
