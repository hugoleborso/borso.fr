import { afterEach, vi } from 'vitest';

const HAS_A_PAGE = typeof document !== 'undefined';

if (HAS_A_PAGE) {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
  });
  // @FollowsBlueprint test-jsdom-gap-stub
  globalThis.ResizeObserver = class {
    observe = vi.fn<(element: Element) => void>();
    unobserve = vi.fn<(element: Element) => void>();
    disconnect = vi.fn<() => void>();
  };
}
