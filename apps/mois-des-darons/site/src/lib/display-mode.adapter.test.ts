import { afterEach, describe, expect, it, vi } from 'vitest';
import { readDeviceDisplay } from './display-mode.adapter';

const IPHONE = { userAgent: 'iPhone', maxTouchPoints: 5 };

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('readDeviceDisplay', () => {
  it('reads a browser tab as not installed', () => {
    expect(readDeviceDisplay({}, IPHONE)).toEqual({ ...IPHONE, isStandalone: false });
  });

  it('reads an iPhone opened from the home screen by the flag of its navigator', () => {
    const fromHomeScreen = { ...IPHONE, standalone: true };
    const inSafari = { ...IPHONE, standalone: false };
    expect(readDeviceDisplay({}, fromHomeScreen).isStandalone).toBe(true);
    expect(readDeviceDisplay({}, inSafari).isStandalone).toBe(false);
  });

  it('reads any other installed app by its display mode', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(readDeviceDisplay().isStandalone).toBe(true);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(readDeviceDisplay().isStandalone).toBe(false);
  });
});
