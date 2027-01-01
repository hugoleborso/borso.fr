// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followPageSlide, SETTLE_DELAY_MS } from './page-slide.setup';

const area = (offsetTop: number, height: number) =>
  Object.assign(new EventTarget(), { offsetTop, height, scale: 1, pageTop: offsetTop });
const page = (visualViewport?: ReturnType<typeof area> | null) => {
  let looks: (() => void)[] = [];
  return Object.assign(new EventTarget(), {
    innerHeight: 682,
    visualViewport,
    document,
    requestAnimationFrame: (look: () => void) => looks.push(look),
    countLooks: () => looks.length,
    showFrame: () => {
      const due = looks;
      looks = [];
      for (const look of due) look();
    },
  });
};
const placeAt = (element: Element | null, top: number) => {
  if (element === null) throw new Error('nothing to place');
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 0, 0));
};
const slideAsIos = (shown: ReturnType<typeof area>, offsetTop: number, height: number) => {
  Object.assign(shown, { offsetTop, height, pageTop: 62 });
  placeAt(document.documentElement, -62);
  placeAt(document.body.lastElementChild, -offsetTop);
};
const readSlide = () => document.documentElement.style.getPropertyValue('--page-slide');

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute('style');
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

// @FollowsBlueprint test-jsdom-gap-stub
describe('followPageSlide', () => {
  it.each(['scroll', 'resize'])('follows the page through a %s, there and back', (event) => {
    const shown = area(0, 682);
    followPageSlide(page(shown));
    expect(readSlide()).toBe('');

    Object.assign(shown, { offsetTop: 79, height: 430, pageTop: 79 });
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

    Object.assign(shown, { offsetTop: 79, height: 430, pageTop: 79 });
    pickTarget(host).dispatchEvent(new Event(event));
    expect(readSlide()).toBe('0 79px');

    Object.assign(shown, { offsetTop: 252, pageTop: 252 });
    vi.advanceTimersByTime(SETTLE_DELAY_MS);
    expect(readSlide()).toBe('0 252px');
  });

  it('stops in the frame where iOS puts the fixed elements back, with no event', () => {
    const shown = area(0, 682);
    const host = page(shown);
    followPageSlide(host);
    slideAsIos(shown, 62, 377);
    shown.dispatchEvent(new Event('scroll'));
    host.showFrame();
    expect(readSlide()).toBe('0 62px');

    placeAt(document.body.lastElementChild, 0);
    host.showFrame();
    expect(readSlide()).toBe('');

    placeAt(document.body.lastElementChild, -62);
    host.showFrame();
    expect(readSlide()).toBe('0 62px');
  });

  it('looks once a frame while a slide is announced, and never otherwise', () => {
    const shown = area(0, 682);
    const host = page(shown);
    followPageSlide(host);
    expect(host.countLooks()).toBe(0);

    slideAsIos(shown, 62, 377);
    shown.dispatchEvent(new Event('resize'));
    shown.dispatchEvent(new Event('scroll'));
    expect(host.countLooks()).toBe(1);

    slideAsIos(shown, 0, 682);
    host.showFrame();
    expect(host.countLooks()).toBe(0);
    expect(readSlide()).toBe('');
  });

  it('measures a fixed element nobody sees, hears or touches', () => {
    followPageSlide(page(area(0, 682)));
    const marker = document.body.lastElementChild;

    expect(marker?.ariaHidden).toBe('true');
    expect(marker?.getAttribute('style')).toBe(
      'position: fixed; top: 0px; left: 0px; width: 0px; height: 0px; pointer-events: none;',
    );
  });

  it.each([null, undefined])('leaves a browser whose area is %s alone', (missing) => {
    expect(() => followPageSlide(page(missing))).not.toThrow();
    expect(readSlide()).toBe('');
  });
});
