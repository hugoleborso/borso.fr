// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachLagoonSea } from './sea-canvas.adapter';
import { makeFakeGl, makeSeaCanvas } from './sea-gl.test-utils';
import { bakeSeaMap } from './sea-map.utils';
import * as painters from './sea-painter.adapter';
import { OPEN_SEA, publishSeaScene, readSeaMode, type SeaScene } from './sea-scene.store';

const VIEW = { left: 1, top: 2, pixelsPerUnit: 3, openedPixelsPerUnit: 4 };
const ISLAND: SeaScene = { land: [{ x: 0, y: 0 }], widerSand: 0.1, locate: () => VIEW };

const paint = vi.fn();
const loadShore = vi.fn();
const frames = new Map<number, FrameRequestCallback>();
const page = {
  lessMotion: Object.assign(new EventTarget(), { matches: false }),
  resize: (): void => undefined,
  release: (): void => undefined,
};
const observe = vi.fn();
const disconnect = vi.fn();

function runFrame(now: number): void {
  const due = [...frames.values()];
  frames.clear();
  for (const frame of due) frame(now);
}

function attach(canvas = makeSeaCanvas(makeFakeGl().context)): HTMLCanvasElement {
  page.release = attachLagoonSea(canvas);
  return canvas;
}

function hidePage(isHidden: boolean): void {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden);
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  frames.clear();
  let asked = 0;
  page.lessMotion = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
    asked += 1;
    frames.set(asked, frame);
    return asked;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('matchMedia', (query: string) =>
    query === '(prefers-reduced-motion: reduce)' ? page.lessMotion : null,
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(onResize: () => void) {
        page.resize = onResize;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  vi.spyOn(painters, 'openSeaPainter').mockReturnValue({ paint, loadShore });
});

afterEach(() => {
  page.release();
  publishSeaScene(OPEN_SEA);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('attachLagoonSea', () => {
  it('draws a live sea on and on, a wave every ten seconds', () => {
    const canvas = attach();
    expect(canvas.dataset.sea).toBe('live');
    expect(readSeaMode()).toBe('live');
    runFrame(0);
    runFrame(16);
    runFrame(2500);
    runFrame(12_500);
    expect(paint.mock.calls).toEqual([
      [OPEN_SEA.locate(), 0],
      [OPEN_SEA.locate(), 0.25],
      [OPEN_SEA.locate(), 0.25],
    ]);
  });

  it('waits a whole frame after the last one it drew', () => {
    attach();
    runFrame(1000);
    runFrame(1016);
    runFrame(1033);
    runFrame(1050);
    expect(paint).toHaveBeenCalledTimes(2);
  });

  it('bakes the shore once per island, and draws where the board is at each frame', () => {
    publishSeaScene(ISLAND);
    attach();
    runFrame(0);
    runFrame(40);
    expect(loadShore).toHaveBeenCalledExactlyOnceWith(bakeSeaMap(ISLAND.land, 0.1));
    expect(paint).toHaveBeenLastCalledWith(VIEW, 0.004);
    publishSeaScene({ ...ISLAND, locate: () => ({ ...VIEW, left: 9 }) });
    runFrame(41);
    expect(loadShore).toHaveBeenCalledOnce();
    expect(paint).toHaveBeenLastCalledWith({ ...VIEW, left: 9 }, 0.0041);
    publishSeaScene(OPEN_SEA);
    runFrame(42);
    expect(loadShore).toHaveBeenCalledTimes(2);
  });

  it('asks for one frame at a time, however often the board moves', () => {
    attach();
    publishSeaScene(ISLAND);
    publishSeaScene(ISLAND);
    expect(frames.size).toBe(1);
  });

  it('stops while the page is hidden, and draws again once it is back', () => {
    attach();
    runFrame(0);
    hidePage(true);
    runFrame(1000);
    expect(frames.size).toBe(0);
    expect(paint).toHaveBeenCalledOnce();
    hidePage(false);
    runFrame(1001);
    expect(paint).toHaveBeenCalledTimes(2);
    expect(frames.size).toBe(1);
  });

  it('draws one still sea under reduced motion, and one more when what it follows moved', () => {
    page.lessMotion.matches = true;
    const canvas = attach();
    expect(canvas.dataset.sea).toBe('still');
    expect(readSeaMode()).toBe('still');
    runFrame(0);
    expect(frames.size).toBe(0);
    page.resize();
    runFrame(1000);
    document.dispatchEvent(new Event('animationend'));
    runFrame(2000);
    expect(observe).toHaveBeenCalledExactlyOnceWith(canvas);
    expect(paint.mock.calls).toEqual([1, 2, 3].map(() => [OPEN_SEA.locate(), 0]));
  });

  it('follows the wish for less motion when it changes', () => {
    const canvas = attach();
    runFrame(0);
    page.lessMotion.matches = true;
    page.lessMotion.dispatchEvent(new Event('change'));
    runFrame(1);
    expect(canvas.dataset.sea).toBe('still');
    expect(paint).toHaveBeenCalledTimes(2);
    expect(frames.size).toBe(0);
  });

  it('leaves the gradient once the graphics context is lost, and draws no more', () => {
    const canvas = attach();
    runFrame(0);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(canvas.dataset.sea).toBe('gradient');
    expect(readSeaMode()).toBe('gradient');
    runFrame(1000);
    expect(paint).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
  });

  it('leaves the gradient without WebGL2, and asks for no frame', () => {
    vi.mocked(painters.openSeaPainter).mockReturnValue(null);
    const canvas = attach();
    expect(canvas.dataset.sea).toBe('gradient');
    expect(readSeaMode()).toBe('gradient');
    expect(frames.size).toBe(0);
    expect(page.release).not.toThrow();
  });

  it('lets go of everything it listened to', () => {
    page.lessMotion.matches = true;
    const canvas = attach();
    runFrame(0);
    page.release();
    expect(frames.size).toBe(0);
    expect(disconnect).toHaveBeenCalledOnce();
    publishSeaScene(ISLAND);
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('animationend'));
    page.lessMotion.dispatchEvent(new Event('change'));
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(frames.size).toBe(0);
    expect(canvas.dataset.sea).toBe('still');
  });

  it('calls off the frame it was waiting for', () => {
    attach();
    expect(frames.size).toBe(1);
    page.release();
    expect(frames.size).toBe(0);
  });

  it('has no frame to call off once the still sea is drawn', () => {
    page.lessMotion.matches = true;
    attach();
    runFrame(0);
    const cancel = vi.fn();
    vi.stubGlobal('cancelAnimationFrame', cancel);
    page.release();
    expect(cancel).not.toHaveBeenCalled();
  });
});
