// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useKeptValue } from './kept-value.hook';

const FIRST = { board: { tiles: [1, 2] }, roads: [{ edge: 4 }] };

// @FollowsBlueprint test-hook-probe
describe('useKeptValue', () => {
  it('answers the first of two equal values, however many times it is asked', () => {
    const { result, rerender } = renderHook((value) => useKeptValue(value), {
      initialProps: FIRST,
    });
    rerender(structuredClone(FIRST));
    rerender(structuredClone(FIRST));
    expect(result.current).toBe(FIRST);
  });

  it('answers a value that differs, with the parts that did not change still the same', () => {
    const { result, rerender } = renderHook((value) => useKeptValue(value), {
      initialProps: FIRST,
    });
    rerender({ ...structuredClone(FIRST), roads: [{ edge: 5 }] });
    expect(result.current.roads).toEqual([{ edge: 5 }]);
    expect(result.current.board).toBe(FIRST.board);
    const changed = result.current;
    rerender(structuredClone(changed));
    expect(result.current).toBe(changed);
  });
});
