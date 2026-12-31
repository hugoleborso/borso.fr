// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BreachReporter, watchScreenPlacement } from './screen-placement.adapter';
import { SETTLE_DELAY_MS } from './screen-placement.core';

const SCREEN_HEIGHT = 800;
const KEYBOARD_TOP = 500;
const FIELD_HEIGHT = 44;

interface MovableArea extends EventTarget {
  offsetTop: number;
  pageTop: number;
  scale: number;
  height: number;
}

function visibleArea(height: number): MovableArea {
  return Object.assign(new EventTarget(), { offsetTop: 0, pageTop: 0, scale: 1, height });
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
    ['a page bouncing past its bottom', 38, SCREEN_HEIGHT],
    ['a page bouncing past its top', -64, SCREEN_HEIGHT],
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

  it('reports no tab bar while the member has pinch zoomed', () => {
    const area = Object.assign(visibleArea(277.6), { offsetTop: 275.3, scale: 1.455 });
    mountTabBar(382, 439);
    watchScreenPlacement({ innerHeight: 491, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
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
    });
  });

  it('reports no focused field while the member has pinch zoomed', () => {
    const area = Object.assign(iphoneAreaOver(275.3, 277.6), { scale: 1.455 });
    watchScreenPlacement({ innerHeight: 491, visualViewport: area, document }, report);

    focusFieldAt('input', 230);
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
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
