import { vi } from 'vitest';

const LARGE_BREAKPOINT_REM = 64;
const ROOT_FONT_PIXELS = 16;
const LARGE_QUERY = `(min-width: ${LARGE_BREAKPOINT_REM}rem)`;

export interface WindowStub {
  readonly resizeTo: (width: number) => void;
  readonly countListeners: () => number;
}

// @FollowsBlueprint test-jsdom-gap-stub
export function stubWindowWidth(initialWidth: number): WindowStub {
  const listeners = new Set<() => void>();
  const shown = { width: initialWidth };
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === LARGE_QUERY && shown.width >= LARGE_BREAKPOINT_REM * ROOT_FONT_PIXELS;
    },
    addEventListener: (event: string, listener: () => void) => {
      if (event === 'change') listeners.add(listener);
    },
    removeEventListener: (event: string, listener: () => void) => {
      if (event === 'change') listeners.delete(listener);
    },
  }));
  return {
    resizeTo: (width) => {
      shown.width = width;
      listeners.forEach((listener) => listener());
    },
    countListeners: () => listeners.size,
  };
}
