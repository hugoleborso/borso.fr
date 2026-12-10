import { describe, expect, it } from 'vitest';
import { selectMeanderLane, selectMomentTone, selectTodoEmphasis } from './today-agenda.core';

// @FollowsBlueprint test-pure-unit
describe('selectMeanderLane', () => {
  it('turns the line at a right angle on every row, alternating its two lanes', () => {
    expect([0, 1, 2, 3].map(selectMeanderLane)).toStrictEqual(['inner', 'outer', 'inner', 'outer']);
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
