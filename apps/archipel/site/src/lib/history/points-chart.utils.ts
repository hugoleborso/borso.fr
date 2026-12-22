export const CHART_WIDTH = 300;
export const CHART_HEIGHT = 140;
const CHART_MARGIN = 6;
const PLOT_WIDTH = CHART_WIDTH - CHART_MARGIN - CHART_MARGIN;
const PLOT_HEIGHT = CHART_HEIGHT - CHART_MARGIN - CHART_MARGIN;
const DECIMALS = 1;

export interface ChartScale {
  readonly highest: number;
  readonly stepCount: number;
}

export function readChartScale(series: readonly (readonly number[])[], floor: number): ChartScale {
  return {
    highest: Math.max(1, floor, ...series.flat()),
    stepCount: Math.max(1, ...series.map((points) => points.length - 1)),
  };
}

export function placeHeight(value: number, scale: ChartScale): number {
  return CHART_HEIGHT - CHART_MARGIN - (value / scale.highest) * PLOT_HEIGHT;
}

// @FollowsBlueprint utils-geometry
export function drawPolyline(points: readonly number[], scale: ChartScale): string {
  const step = PLOT_WIDTH / scale.stepCount;
  return points
    .map((value, index) => {
      const across = CHART_MARGIN + index * step;
      const down = placeHeight(value, scale);
      return `${across.toFixed(DECIMALS)},${down.toFixed(DECIMALS)}`;
    })
    .join(' ');
}

export const CHART_LEFT = CHART_MARGIN;
export const CHART_RIGHT = CHART_WIDTH - CHART_MARGIN;
