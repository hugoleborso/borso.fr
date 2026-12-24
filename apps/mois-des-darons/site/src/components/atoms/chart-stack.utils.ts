import type { SeriesColor } from '../../lib/series-color.types';
import type { ChartSeries } from './chart-drawing.types';

interface StackSegment {
  readonly key: string;
  readonly color: SeriesColor;
  readonly from: number;
  readonly to: number;
}

export interface ValueStack {
  readonly segments: readonly StackSegment[];
  readonly total: number;
  readonly isCounted: boolean;
}

// @FollowsBlueprint utils-geometry
export function stackValues(series: readonly ChartSeries[], index: number): ValueStack {
  let total = 0;
  const segments = series.flatMap(({ key, color, values }) => {
    const value = values[index] ?? 0;
    if (value <= 0) return [];
    const from = total;
    total += value;
    return [{ key, color, from, to: total }];
  });
  return { segments, total, isCounted: series.some(({ values }) => values[index] != null) };
}
