import type { SeriesColor } from '../../lib/series-color.types';

const CLASS_BY_COLOR: Readonly<Record<SeriesColor, string>> = {
  1: 'text-series-1',
  2: 'text-series-2',
  3: 'text-series-3',
  4: 'text-series-4',
  5: 'text-series-5',
  6: 'text-series-6',
  7: 'text-series-7',
  8: 'text-series-8',
  other: 'text-series-other',
};

// @FollowsBlueprint core-lookup-table
export function selectSeriesClass(color: SeriesColor): string {
  return CLASS_BY_COLOR[color];
}
