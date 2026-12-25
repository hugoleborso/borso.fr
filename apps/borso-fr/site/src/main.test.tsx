// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const mountedGalaxy = vi.hoisted((): { pausedFlags: (boolean | undefined)[] } => ({
  pausedFlags: [],
}));

vi.mock('./observability/error-reporting.setup', () => ({}));

vi.mock('./components/organisms/Galaxy', () => ({
  Galaxy: ({ isAnimationPaused }: { readonly isAnimationPaused?: boolean }) => {
    mountedGalaxy.pausedFlags.push(isAnimationPaused);
    return null;
  },
}));

// @FollowsBlueprint test-jsdom-gap-stub
function installMatchMediaAskingForLessMotion(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ media: query, matches: query === REDUCED_MOTION_QUERY }),
  });
}

describe('the landing page', () => {
  it('holds the galaxy still for a reader who asked for less motion', async () => {
    document.body.innerHTML = '<div id="bg-canvas-wrap"></div>';
    installMatchMediaAskingForLessMotion();

    await act(async () => {
      await import('./main');
    });

    expect(mountedGalaxy.pausedFlags.length).toBeGreaterThan(0);
    expect(mountedGalaxy.pausedFlags.every((isPaused) => isPaused === true)).toBe(true);
  });
});
