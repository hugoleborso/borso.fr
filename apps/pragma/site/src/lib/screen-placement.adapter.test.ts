// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BreachReporter, watchScreenPlacement } from './screen-placement.adapter';
import { SETTLE_DELAY_MS } from './screen-placement.core';

const SCREEN_HEIGHT = 800;
const KEYBOARD_TOP = 500;
const FIELD_HEIGHT = 44;
const IPHONE_WIDTH = 402;
const IPHONE_CLIENT_HEIGHT = 714;

interface MovableArea extends EventTarget {
  offsetTop: number;
  pageTop: number;
  width: number;
  height: number;
}

function visibleArea(height: number): MovableArea {
  return Object.assign(new EventTarget(), {
    offsetTop: 0,
    pageTop: 0,
    width: IPHONE_WIDTH,
    height,
  });
}

function placedElement<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  top: number,
  bottom: number,
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  const box = DOMRect.fromRect({ x: 0, y: top, width: 375, height: bottom - top });
  return Object.assign(element, { getBoundingClientRect: () => box });
}

function mountTabBar(top: number, bottom: number): void {
  const tabBar = placedElement('nav', top, bottom);
  tabBar.dataset.bottomBar = '';
  document.body.append(tabBar);
}

function focusFieldAt(tag: 'input' | 'textarea', top: number): void {
  const field = placedElement(tag, top, top + FIELD_HEIGHT);
  document.body.append(field);
  field.focus();
}

function placeDocumentAt(top: number): void {
  const box = DOMRect.fromRect({ x: 0, y: top, width: 375, height: 2000 });
  vi.spyOn(document.documentElement, 'getBoundingClientRect').mockReturnValue(box);
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(IPHONE_WIDTH);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(IPHONE_CLIENT_HEIGHT);
}

function iphoneAreaOver(pageTop: number, height: number): MovableArea {
  placeDocumentAt(-pageTop);
  return Object.assign(visibleArea(height), { offsetTop: pageTop, pageTop });
}

describe('watchScreenPlacement', () => {
  let report: ReturnType<typeof vi.fn<BreachReporter>>;

  beforeEach(() => {
    vi.useFakeTimers();
    report = vi.fn<BreachReporter>();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('does nothing without a visual viewport', () => {
    expect(() =>
      watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: null, document }, report),
    ).not.toThrow();
  });

  it('reports a tab bar off the layout bottom once the screen settles', () => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(444, 500);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS - 1);
    expect(report).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(report).toHaveBeenCalledExactlyOnceWith('tab-bar-off-layout-bottom', {
      element: { top: 444, bottom: 500 },
      visible: { top: 0, bottom: SCREEN_HEIGHT },
      layoutHeight: SCREEN_HEIGHT,
      zoom: 1,
    });
  });

  it.each([
    ['01d35a63', { top: 373, bottom: 430 }, { offsetTop: 79, height: 430 }, 682],
    ['f382d355', { top: -193.2, bottom: -136.2 }, { offsetTop: 185.9, height: -136.5 }, 802],
    ['160e0e25', { top: 971, bottom: 1028 }, { offsetTop: 0, height: 837 }, 837],
    ['6f66e202', { top: 687, bottom: 744 }, { offsetTop: 0, height: 712 }, 712],
    ['9eb533ed', { top: 722.3, bottom: 779.3 }, { offsetTop: 0, height: 722.7 }, 722],
  ])('reports the bar lost in event %s', (_event, bar, shown, innerHeight) => {
    const area = Object.assign(visibleArea(innerHeight), shown);
    mountTabBar(bar.top, bar.bottom);
    watchScreenPlacement({ innerHeight, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledExactlyOnceWith('tab-bar-off-layout-bottom', expect.anything());
  });

  it.each([
    ['a negative visible height', 186, -136],
    ['a visible area shorter than the layout', 0, KEYBOARD_TOP],
    ['a visible area taller than the layout', 0, SCREEN_HEIGHT + 191],
  ])('reports nothing for a bar at the layout bottom under %s', (_state, offsetTop, height) => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    Object.assign(area, { offsetTop, height });
    area.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ['pulled below its top', { innerHeight: 637, offsetTop: 0, pageTop: 0 }, 714],
    ['pushed above its bottom', { innerHeight: 714, offsetTop: 188, pageTop: 1688 }, 526],
  ])('reports nothing for the bar of an iPhone page %s by a finger', (_state, shown, bottom) => {
    const { innerHeight, offsetTop, pageTop } = shown;
    const area = Object.assign(iphoneAreaOver(pageTop, 714), { offsetTop });
    mountTabBar(bottom - 57, bottom);
    watchScreenPlacement({ innerHeight, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ['pinched', { innerHeight: 408, width: 230, height: 408, offsetTop: 105, pageTop: 105 }, 609],
    ['scrolled', { innerHeight: 431, width: 230, height: 431, offsetTop: 283, pageTop: 401 }, 431],
    [
      'zoomed a little',
      { innerHeight: 603, width: 321, height: 603, offsetTop: 37.9, pageTop: 631 },
      676.1,
    ],
    [
      'barely zoomed',
      { innerHeight: 710, width: 400, height: 710, offsetTop: 1.3, pageTop: 77 },
      712.7,
    ],
    [
      'barely zoomed, bars of Safari folded',
      { innerHeight: 739, width: 394, height: 739, offsetTop: 0, pageTop: 577 },
      738.7,
    ],
  ])('tells a tab bar in place from a lost one on an iPhone %s', (_state, shown, inPlace) => {
    const { innerHeight, pageTop, ...figures } = shown;
    const area = Object.assign(iphoneAreaOver(pageTop, figures.height), figures);
    watchScreenPlacement({ innerHeight, visualViewport: area, document }, report);

    mountTabBar(inPlace - 57, inPlace);
    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);
    expect(report).not.toHaveBeenCalled();

    document.body.replaceChildren();
    mountTabBar(inPlace - 117, inPlace - 60);
    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);
    expect(report).toHaveBeenCalledExactlyOnceWith('tab-bar-off-layout-bottom', expect.anything());
  });

  it('says how far the page was zoomed, and gives the bar and the layout in one frame', () => {
    const area = Object.assign(iphoneAreaOver(100, 357), { width: 201 });
    mountTabBar(500, 557);
    watchScreenPlacement({ innerHeight: 357, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledExactlyOnceWith('tab-bar-off-layout-bottom', {
      element: { top: 600, bottom: 657 },
      visible: { top: 100, bottom: 457 },
      layoutHeight: 714,
      zoom: 2,
    });
  });

  it('reports nothing while the tab bar rests on the layout bottom', () => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it('reports a breach once per page load', () => {
    const area = visibleArea(KEYBOARD_TOP);
    mountTabBar(444, 500);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);
    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledOnce();
  });

  it('reports a focused text area left under the keyboard', () => {
    const area = visibleArea(KEYBOARD_TOP);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    focusFieldAt('textarea', 620);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledExactlyOnceWith('focused-field-off-screen', {
      element: { top: 620, bottom: 664 },
      visible: { top: 0, bottom: KEYBOARD_TOP },
      layoutHeight: SCREEN_HEIGHT,
      zoom: 1,
    });
  });

  it('reports a focused input left under the keyboard', () => {
    const area = visibleArea(KEYBOARD_TOP);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    focusFieldAt('input', 620);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledWith('focused-field-off-screen', expect.anything());
  });

  it('reports nothing for a focused field above the keyboard', () => {
    const area = visibleArea(KEYBOARD_TOP);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    focusFieldAt('input', 300);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ['event 68ca5384', 181, 255, 379, 634],
    ['a page scrolled over its keyboard', 30, 212, 404, 714],
  ])(
    'reports nothing for a field in sight on an iPhone, in %s',
    (_state, fieldTop, pageTop, height, innerHeight) => {
      const area = iphoneAreaOver(pageTop, height);
      watchScreenPlacement({ innerHeight, visualViewport: area, document }, report);

      focusFieldAt('input', fieldTop);
      vi.advanceTimersByTime(SETTLE_DELAY_MS);

      expect(report).not.toHaveBeenCalled();
    },
  );

  it('reports a field under the keyboard of an iPhone whose page is scrolled', () => {
    const area = iphoneAreaOver(212, 404);
    watchScreenPlacement({ innerHeight: 714, visualViewport: area, document }, report);

    focusFieldAt('input', 442);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledExactlyOnceWith('focused-field-off-screen', {
      element: { top: 654, bottom: 698 },
      visible: { top: 212, bottom: 616 },
      layoutHeight: 714,
      zoom: 1,
    });
  });

  it.each([
    ['in sight at the top', 0, 0],
    ['in sight just above the keyboard', 170, 0],
    ['under the keyboard', 205, 1],
    ['scrolled above the screen', -188, 1],
  ])('judges a field %s on an iPhone zoomed over its keyboard', (_state, fieldTop, reports) => {
    const area = Object.assign(iphoneAreaOver(343.4, 214.7), { width: 224.7 });
    watchScreenPlacement({ innerHeight: 399, visualViewport: area, document }, report);

    focusFieldAt('input', fieldTop);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledTimes(reports);
  });

  it('ignores a focused element that takes no typing', () => {
    const area = visibleArea(KEYBOARD_TOP);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);
    const button = placedElement('button', 620, 660);
    document.body.append(button);

    button.focus();
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });
});
