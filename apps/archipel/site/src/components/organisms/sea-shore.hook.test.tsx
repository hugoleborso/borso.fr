// @vitest-environment jsdom
import { OPEN_SEA, readSeaScene, subscribeToSeaScene } from '@site/lib/sea/sea-scene.store';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSeaShore } from './sea-shore.hook';

const WHOLE = { left: -5, top: -4, width: 10, height: 8 };
const VISIBLE = { left: -1, top: -2, width: 5, height: 4 };

function placeFrame(frame: Element, left: number): Element {
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, 100, 500, 400));
  return frame;
}

function makeFrame(left: number): Element {
  return placeFrame(document.createElement('div'), left);
}

function shoreOf(frame: Element | null, land = [{ x: 0, y: 0 }]) {
  return { land, widerSand: 0.1, whole: { ...WHOLE }, visible: { ...VISIBLE }, frame };
}

function stubResizes() {
  const resizes: (() => void)[] = [];
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly observe = observe;
      readonly disconnect = disconnect;
      constructor(onResize: () => void) {
        resizes.push(onResize);
      }
    },
  );
  return { resizes, observe, disconnect };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('useSeaShore', () => {
  it('gives the sea the land, and where the board stands when the sea asks', () => {
    const frame = makeFrame(20);
    renderHook(useSeaShore, { initialProps: shoreOf(frame) });
    expect(readSeaScene().land).toEqual([{ x: 0, y: 0 }]);
    expect(readSeaScene().widerSand).toBe(0.1);
    expect(readSeaScene().locate()).toStrictEqual({
      left: 120,
      top: 300,
      pixelsPerUnit: 100,
      openedPixelsPerUnit: 50,
    });
    placeFrame(frame, 30);
    expect(readSeaScene().locate().left).toBe(130);
  });

  it('says nothing before the board is measured', () => {
    renderHook(useSeaShore, { initialProps: shoreOf(null) });
    expect(readSeaScene()).toBe(OPEN_SEA);
  });

  it('keeps the same land while nothing of it changed, so its map is baked once', () => {
    const frame = makeFrame(20);
    const { rerender } = renderHook(useSeaShore, { initialProps: shoreOf(frame) });
    const { land } = readSeaScene();
    const onScene = vi.fn();
    const stop = subscribeToSeaScene(onScene);
    rerender(shoreOf(frame));
    expect(onScene).not.toHaveBeenCalled();
    rerender({ ...shoreOf(frame), visible: WHOLE });
    expect(readSeaScene().land).toBe(land);
    expect(readSeaScene().locate().pixelsPerUnit).toBe(50);
    stop();
  });

  it('tells the sea again when the board or the box around it changes size, so a still sea follows it too', () => {
    const { resizes, observe, disconnect } = stubResizes();
    const box = document.createElement('div');
    const frame = makeFrame(20);
    box.append(frame);
    const { unmount } = renderHook(useSeaShore, { initialProps: shoreOf(frame) });
    expect(observe.mock.calls).toStrictEqual([[frame], [box]]);
    const onScene = vi.fn();
    const stop = subscribeToSeaScene(onScene);
    resizes.forEach((resize) => resize());
    expect(onScene).toHaveBeenCalledOnce();
    stop();
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('watches the board alone when no box holds it', () => {
    const { observe } = stubResizes();
    const frame = makeFrame(20);
    renderHook(useSeaShore, { initialProps: shoreOf(frame) });
    expect(observe.mock.calls).toStrictEqual([[frame]]);
  });

  it('takes the land away with the screen', () => {
    const { unmount } = renderHook(useSeaShore, { initialProps: shoreOf(makeFrame(20)) });
    unmount();
    expect(readSeaScene()).toBe(OPEN_SEA);
  });
});
