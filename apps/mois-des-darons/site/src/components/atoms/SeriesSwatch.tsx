import { clsx } from 'clsx';
import type { SeriesColor } from '../../lib/series-color.types';
import { selectSeriesClass } from './series-color.core';

// @FollowsBlueprint atom-plain
export function SeriesSwatch({ color }: { readonly color: SeriesColor }) {
  return <span className={clsx('size-2.5 shrink-0 bg-current', selectSeriesClass(color))} />;
}
