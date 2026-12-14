import { describe, expect, it } from 'vitest';
import {
  selectMeanderLane,
  selectMeanderStretch,
  selectMomentTone,
  selectTodoEmphasis,
} from './today-agenda.core';

// @FollowsBlueprint test-pure-unit
describe('selectMeanderLane', () => {
  it('turns the line at a right angle on every row, alternating its two lanes', () => {
    expect([0, 1, 2, 3].map(selectMeanderLane)).toStrictEqual(['inner', 'outer', 'inner', 'outer']);
  });
});

describe('selectMeanderStretch', () => {
  it('starts the line at the first station and ends it at the last one', () => {
    expect([0, 1, 2, 3].map((position) => selectMeanderStretch(position, 4))).toStrictEqual([
      'first',
      'middle',
      'middle',
      'last',
    ]);
  });

  it('draws no line through a card that holds one station', () => {
    expect(selectMeanderStretch(0, 1)).toBe('only');
  });
});

describe('selectMomentTone', () => {
  it('draws the line in terracotta through today and quiet elsewhere', () => {
    expect(selectMomentTone('today')).toBe('now');
    expect(selectMomentTone('week')).toBe('ahead');
    expect(selectMomentTone('later')).toBe('ahead');
    expect(selectMomentTone('undated')).toBe('ahead');
  });
});

describe('selectTodoEmphasis', () => {
  it('rings a todo overdue in red and one due today in terracotta, no other', () => {
    expect(selectTodoEmphasis('overdue')).toBe('overdue');
    expect(selectTodoEmphasis('today')).toBe('today');
    expect(selectTodoEmphasis('tomorrow')).toBe('none');
    expect(selectTodoEmphasis('upcoming')).toBe('none');
    expect(selectTodoEmphasis('none')).toBe('none');
    expect(selectTodoEmphasis('settled')).toBe('none');
  });
});
