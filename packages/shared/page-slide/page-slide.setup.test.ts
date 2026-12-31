// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followPageSlide, SETTLE_DELAY_MS } from './page-slide.setup';

const area = (offsetTop: number, height: number) =>
  Object.assign(new EventTarget(), { offsetTop, height, scale: 1 });
const page = (visualViewport: ReturnType<typeof area> | null) =>
  Object.assign(new EventTarget(), { innerHeight: 682, visualViewport, document });
const readSlide = () => document.documentElement.style.getPropertyValue('--page-slide');

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute('style');
});

// @FollowsBlueprint test-jsdom-gap-stub
describe('followPageSlide', () => {
  it.each(['scroll', 'resize'])('follows the page through a %s, there and back', (event) => {
    const shown = area(0, 682);
    followPageSlide(page(shown));
    expect(readSlide()).toBe('');

    Object.assign(shown, { offsetTop: 79, height: 430 });
    shown.dispatchEvent(new Event(event));
    expect(readSlide()).toBe('0 79px');

    Object.assign(shown, { offsetTop: 0, height: 682 });
    shown.dispatchEvent(new Event(event));
    expect(readSlide()).toBe('');
  });

  it.each([
    ['pageshow', (host: EventTarget) => host],
    ['visibilitychange', () => document],
  ])('reads again at a %s, then once iOS has settled', (event, pickTarget) => {
    vi.useFakeTimers();
    const shown = area(0, 682);
    const host = page(shown);
    followPageSlide(host);

    Object.assign(shown, { offsetTop: 79, height: 430 });
    pickTarget(host).dispatchEvent(new Event(event));
    expect(readSlide()).toBe('0 79px');

    shown.offsetTop = 252;
    vi.advanceTimersByTime(SETTLE_DELAY_MS);
    expect(readSlide()).toBe('0 252px');
  });

  it('leaves a browser that announces no area alone', () => {
    expect(() => followPageSlide(page(null))).not.toThrow();
    expect(readSlide()).toBe('');
  });
});
