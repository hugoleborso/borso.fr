import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettledValue } from './settled-value.hook';

const DELAY_MS = 400;

describe('useSettledValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the value once the typing has stopped, and clears it at once', () => {
    const { result } = renderHook(() => useSettledValue('', DELAY_MS));
    act(() => result.current.settleLater('Bohemian'));
    expect(result.current.settledValue).toBe('');
    act(() => {
      vi.advanceTimersByTime(DELAY_MS);
    });
    expect(result.current.settledValue).toBe('Bohemian');
    act(() => result.current.settleNow(''));
    expect(result.current.settledValue).toBe('');
  });

  it('leaves no timer behind when its component leaves the screen', () => {
    const { result, unmount } = renderHook(() => useSettledValue('', DELAY_MS));
    act(() => result.current.settleLater('Bohemian'));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
