// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const browser = vi.hoisted(() => ({ isDrawing3d: true }));

const mountedGalaxy = vi.hoisted((): { pausedFlags: (boolean | undefined)[] } => ({
  pausedFlags: [],
}));

vi.mock('./observability/error-reporting.setup', () => ({}));

vi.mock('@borso/shared/fitted-text/fitted-text', () => ({ keepLargeTextInItsBox: vi.fn() }));

vi.mock('./warp/webgl-support.adapter', () => ({ isWebglOffered: () => browser.isDrawing3d }));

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

async function openLandingPage(isDrawing3d: boolean): Promise<void> {
  document.body.innerHTML = '<div id="bg-canvas-wrap"></div>';
  installMatchMediaAskingForLessMotion();
  mountedGalaxy.pausedFlags = [];
  browser.isDrawing3d = isDrawing3d;
  vi.resetModules();
  await act(async () => {
    await import('./main');
  });
}

describe('the landing page', () => {
  it('holds the galaxy still for a reader who asked for less motion', async () => {
    await openLandingPage(true);
    expect(mountedGalaxy.pausedFlags.length).toBeGreaterThan(0);
    expect(mountedGalaxy.pausedFlags.every((isPaused) => isPaused === true)).toBe(true);
  });

  it('opens without its galaxy in a browser that draws no 3D', async () => {
    await openLandingPage(false);
    expect(mountedGalaxy.pausedFlags).toEqual([]);
  });
});
