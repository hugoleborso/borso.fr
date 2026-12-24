import { SHORT_PHONE_HEIGHT_PX } from '@borso/shared/interface/design-system';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BOTTOM_GAP_PROPERTY,
  pinBottomBarsToVisualViewport,
  SHORT_SCREEN_ATTRIBUTE,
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

describe('pinBottomBarsToVisualViewport', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty(BOTTOM_GAP_PROPERTY);
    document.documentElement.removeAttribute(SHORT_SCREEN_ATTRIBUTE);
  });

  it('marks the screen as short while under 667 px of it is visible', () => {
    const area = visibleArea(0, SHORT_PHONE_HEIGHT_PX);
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));
    expect(document.documentElement.hasAttribute(SHORT_SCREEN_ATTRIBUTE)).toBe(false);

    area.height = SHORT_PHONE_HEIGHT_PX - 1;
    area.dispatchEvent(new Event('resize'));
    expect(document.documentElement.hasAttribute(SHORT_SCREEN_ATTRIBUTE)).toBe(true);

    area.height = SHORT_PHONE_HEIGHT_PX;
    area.dispatchEvent(new Event('resize'));
    expect(document.documentElement.hasAttribute(SHORT_SCREEN_ATTRIBUTE)).toBe(false);
  });

  it('writes no gap while the visible area fills the layout viewport', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);

    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));

    expect(readBottomGap()).toBe('0px');
  });

  it('lifts the bars to the bottom of the visible area when the keyboard shrinks it', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));

    area.height = SCREEN_HEIGHT - KEYBOARD_HEIGHT;
    area.dispatchEvent(new Event('resize'));

    expect(readBottomGap()).toBe(`${KEYBOARD_HEIGHT}px`);
  });

  it('follows the visible area as it scrolls over the layout viewport', () => {
    const area = visibleArea(0, SCREEN_HEIGHT - KEYBOARD_HEIGHT);
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = 120;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('180px');
  });

  it('keeps the bars still while the page bounces past its top', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = -60;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('0px');
  });

  it('keeps the bars still while the page bounces past its bottom', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, area));

    area.offsetTop = 60;
    area.dispatchEvent(new Event('scroll'));

    expect(readBottomGap()).toBe('0px');
  });

  it('pulls the bars down when the layout viewport stays shorter than the screen', () => {
    const area = visibleArea(0, SCREEN_HEIGHT);

    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT - KEYBOARD_HEIGHT, area));

    expect(readBottomGap()).toBe(`-${KEYBOARD_HEIGHT}px`);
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
    pinBottomBarsToVisualViewport(host);

    host.innerHeight = SCREEN_HEIGHT;
    announce(host);

    expect(readBottomGap()).toBe(`${KEYBOARD_HEIGHT}px`);
  });

  it('leaves the bars on the layout viewport in a browser with no visual viewport', () => {
    pinBottomBarsToVisualViewport(viewportHost(SCREEN_HEIGHT, null));

    expect(readBottomGap()).toBe('');
  });
});
