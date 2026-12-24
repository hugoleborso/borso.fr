import { describe, expect, it, vi } from 'vitest';
import { selectFadeClass } from './series-focus.core';

// @FollowsBlueprint test-pure-unit
describe('selectFadeClass', () => {
  it('fades every series but the one in focus', () => {
    const focus = { focusedKey: '1', onFocus: vi.fn() };
    expect(selectFadeClass(focus, '2')).toBe('opacity-15');
    expect(selectFadeClass(focus, '1')).toBe('');
  });

  it('fades nothing while no series is in focus', () => {
    expect(selectFadeClass({ focusedKey: null, onFocus: vi.fn() }, '1')).toBe('');
    expect(selectFadeClass(null, '1')).toBe('');
  });
});
