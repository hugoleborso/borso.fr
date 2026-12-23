import { describe, expect, it } from 'vitest';
import {
  LABEL_KEY_BY_MEMORY_MEASURE,
  MEMORY_MEASURES,
  selectMemoryMeasure,
} from './memory-measure.core';

// @FollowsBlueprint test-pure-unit
describe('selectMemoryMeasure', () => {
  it('reads each measure, and the last 30 days for anything else', () => {
    expect(MEMORY_MEASURES.map(selectMemoryMeasure)).toEqual(['retention', 'weeks', 'accuracy']);
    expect(selectMemoryMeasure('hourly')).toBe('retention');
    expect(MEMORY_MEASURES.map((measure) => LABEL_KEY_BY_MEMORY_MEASURE[measure])).toEqual([
      'stats.recent-retention.title',
      'stats.retention.title',
      'stats.accuracy.title',
    ]);
  });
});
