// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SETTLE_DELAY_MS } from './screen-placement.core';
import {
  BOTTOM_GAP_PROPERTY,
  liftSheetsAboveKeyboard,
  type ViewportHost,
  type VisibleArea,
} from './visual-viewport.adapter';

const SCREEN_HEIGHT = 800;
const KEYBOARD_HEIGHT = 300;

interface MovableArea extends VisibleArea {
  offsetTop: number;
  height: number;
}

function visibleArea(offsetTop: number, height: number): MovableArea {
  return Object.assign(new EventTarget(), { offsetTop, height });
}

interface ResizableHost extends ViewportHost {
  innerHeight: number;
}

function viewportHost(innerHeight: number, visualViewport: VisibleArea | null): ResizableHost {
  return Object.assign(new EventTarget(), { innerHeight, visualViewport, document });
}

function readBottomGap(): string {
  return document.documentElement.style.getPropertyValue(BOTTOM_GAP_PROPERTY);
}

describe('liftSheetsAboveKeyboard', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.style.removeProperty(BOTTOM_GAP_PROPERTY);
  });

  it('writes no gap while the visible area fills the layout viewport', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);

    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    expect(readBottomGap()).toBe('0px');
  });

  it('writes the height the keyboard takes', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    area.height = SCREEN_HEIGHT - KEYBOARD_HEIGHT;
    area.dispatchEvent(new Event('resize'));

    expect(readBottomGap()).toBe(`${KEYBOARD_HEIGHT}px`);
  });

  it('follows the visible area as it scrolls over the layout viewport', () => {
    const area = visibleArea(0, SCREEN_HEIGHT - KEYBOARD_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = 120;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('180px');
  });

  it('writes no gap while the page bounces past its top', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = -60;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('0px');
  });

  it('writes no gap while the page bounces past its bottom', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = 60;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('0px');
  });

  it('writes no gap when the browser reports a negative height', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = 186;
    area.height = -136;
    area.dispatchEvent(new Event('resize'));

    expect(readBottomGap()).toBe('0px');
  });

  it('rewrites the gap once the screen settles without announcing its last height', () => {
    vi.useFakeTimers();
    const area = visibleArea(0, SCREEN_HEIGHT);
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, area));
    area.dispatchEvent(new Event('resize'));
    expect(readBottomGap()).toBe('0px');

    area.height = SCREEN_HEIGHT - KEYBOARD_HEIGHT;
    vi.advanceTimersByTime(SETTLE_DELAY_MS);

    expect(readBottomGap()).toBe(`${KEYBOARD_HEIGHT}px`);
  });

  it.each([
    ['the window resizes', (host: ResizableHost) => host.dispatchEvent(new Event('resize'))],
    ['the page is shown again', (host: ResizableHost) => host.dispatchEvent(new Event('pageshow'))],
    [
      'the app comes back to the foreground',
      () => document.dispatchEvent(new Event('visibilitychange')),
    ],
  ])('rewrites the gap from the new layout height when %s', (_moment, announce) => {
    const area = visibleArea(0, SCREEN_HEIGHT - KEYBOARD_HEIGHT);
    const host = viewportHost(SCREEN_HEIGHT - KEYBOARD_HEIGHT, area);
    liftSheetsAboveKeyboard(host);

    host.innerHeight = SCREEN_HEIGHT;
    announce(host);

    expect(readBottomGap()).toBe(`${KEYBOARD_HEIGHT}px`);
  });

  it('writes nothing in a browser with no visual viewport', () => {
    liftSheetsAboveKeyboard(viewportHost(SCREEN_HEIGHT, null));

    expect(readBottomGap()).toBe('');
  });
});
