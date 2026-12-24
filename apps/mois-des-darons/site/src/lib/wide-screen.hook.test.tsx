import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useIsWideScreen } from './wide-screen.hook';

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-hook-probe
it('follows the width of the screen, until it is gone', () => {
  let isWide = false;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return isWide;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  const { result, unmount } = renderHook(() => useIsWideScreen());
  expect(result.current).toBe(false);
  isWide = true;
  act(() => {
    for (const listener of listeners) listener();
  });
  expect(result.current).toBe(true);
  unmount();
  expect(listeners.size).toBe(0);
});
