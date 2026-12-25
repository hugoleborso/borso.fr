import { describe, expect, it } from 'vitest';
import { SERIES_COLORS } from '../../lib/series-color.types';
import { selectSeriesClass } from './series-color.core';

// @FollowsBlueprint test-exhaustive-domain
describe('selectSeriesClass', () => {
  it('has one class for each colour', () => {
    expect([...SERIES_COLORS, 'other' as const].map(selectSeriesClass)).toEqual([
      'text-series-1',
      'text-series-2',
      'text-series-3',
      'text-series-4',
      'text-series-5',
      'text-series-6',
      'text-series-7',
      'text-series-8',
      'text-series-other',
    ]);
  });
});
