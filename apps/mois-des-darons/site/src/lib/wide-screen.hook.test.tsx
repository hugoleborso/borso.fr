import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useIsWideScreen } from './wide-screen.hook';

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-hook-probe
it('follows the width of the screen, until it is gone', () => {
  const query = Object.assign(new EventTarget(), { matches: false });
  const add = vi.spyOn(query, 'addEventListener');
  const remove = vi.spyOn(query, 'removeEventListener');
  vi.stubGlobal('matchMedia', () => query);
  const { result, unmount } = renderHook(() => useIsWideScreen());
  expect(result.current).toBe(false);
  query.matches = true;
  act(() => {
    query.dispatchEvent(new Event('change'));
  });
  expect(result.current).toBe(true);
  expect(remove).not.toHaveBeenCalled();
  unmount();
  expect(remove.mock.calls).toEqual(add.mock.calls);
});
