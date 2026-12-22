import { describe, expect, it } from 'vitest';
import { selectForDay, selectSeveralForDay } from './day-rotation.core';

const CHOICES = ['a', 'b', 'c'];

// @FollowsBlueprint test-pure-unit
describe('selectForDay', () => {
  it('goes round the choices, one a day', () => {
    const days = ['1970-01-01', '1970-01-02', '1970-01-03', '1970-01-04'];
    expect(days.map((day) => selectForDay(CHOICES, day))).toEqual(['a', 'b', 'c', 'a']);
  });

  it('refuses an empty list', () => {
    expect(() => selectForDay([], '1970-01-01')).toThrow(
      'expected at least one choice for the day',
    );
  });
});

describe('selectSeveralForDay', () => {
  it('slides over the choices and wraps', () => {
    expect(selectSeveralForDay(CHOICES, 2, '1970-01-01')).toEqual(['a', 'b']);
    expect(selectSeveralForDay(CHOICES, 2, '1970-01-02')).toEqual(['b', 'c']);
    expect(selectSeveralForDay(CHOICES, 2, '1970-01-03')).toEqual(['c', 'a']);
  });

  it('gives what there is when fewer are left than asked', () => {
    expect(selectSeveralForDay(CHOICES, 5, '1970-01-02')).toEqual(['b', 'c', 'a']);
    expect(selectSeveralForDay([], 2, '1970-01-02')).toEqual([]);
  });
});
