// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BreachReporter, watchScreenPlacement } from './screen-placement.adapter';
import { SETTLE_DELAY_MS } from './screen-placement.core';

const SCREEN_HEIGHT = 800;
const KEYBOARD_TOP = 500;

interface MovableArea extends EventTarget {
  offsetTop: number;
  height: number;
}

function visibleArea(height: number): MovableArea {
  return Object.assign(new EventTarget(), { offsetTop: 0, height });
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
  const field = placedElement(tag, top, top + 40);
  document.body.append(field);
  field.focus();
}

describe('watchScreenPlacement', () => {
  let report: ReturnType<typeof vi.fn<BreachReporter>>;

  beforeEach(() => {
    vi.useFakeTimers();
    report = vi.fn<BreachReporter>();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('does nothing without a visual viewport', () => {
    expect(() =>
      watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: null, document }, report),
    ).not.toThrow();
  });

  it('reports a tab bar left under the keyboard once the screen settles', () => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.height = KEYBOARD_TOP;
    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS - 1);
    expect(report).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(report).toHaveBeenCalledExactlyOnceWith('tab-bar-off-visible-bottom', {
      element: { top: 744, bottom: 800 },
      visible: { top: 0, bottom: KEYBOARD_TOP },
      layoutHeight: SCREEN_HEIGHT,
    });
  });

  it('checks again after the visible screen scrolls', () => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.height = KEYBOARD_TOP;
    area.offsetTop = 60;
    area.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).toHaveBeenCalledWith(
      'tab-bar-off-visible-bottom',
      expect.objectContaining({ visible: { top: 60, bottom: KEYBOARD_TOP + 60 } }),
    );
  });

  it.each([
    ['a page bouncing past its bottom', 38, SCREEN_HEIGHT],
    ['a page bouncing past its top', -64, SCREEN_HEIGHT],
    ['a negative visible height', 186, -136],
  ])('reports nothing from %s', (_measurement, offsetTop, height) => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    Object.assign(area, { offsetTop, height });
    area.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it('reports nothing while the tab bar rests on the visible bottom', () => {
    const area = visibleArea(SCREEN_HEIGHT);
    mountTabBar(744, 800);
    watchScreenPlacement({ innerHeight: SCREEN_HEIGHT, visualViewport: area, document }, report);

    area.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(report).not.toHaveBeenCalled();
  });

  it('reports a breach once per page load', () => {
    const area = visibleArea(KEYBOARD_TOP);
    mountTabBar(744, 800);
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
      element: { top: 620, bottom: 660 },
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
