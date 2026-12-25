// @vitest-environment jsdom
import type { Point } from '@site/lib/board/board-geometry.core';
import type { Bounds } from '@site/lib/board/board-layout.core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  applyGestureStep,
  frameWholeBoard,
  readVisibleBox,
  readWheelFactor,
  settleCamera,
  zoomAround,
} from './board-camera.core';
import { type BoardTap, useBoardCamera, useMeasuredViewport } from './board-camera.hook';
import { clientToBoard } from './board-viewport.core';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const boundsSchema = z.object({
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});
const BOUNDS: Bounds = { left: 0, top: 0, width: 100, height: 100 };
const VIEWPORT = { left: 10, top: 20, width: 200, height: 200 };
const WHEEL_DELTA = -400;
const captured: number[] = [];

function measureLaidOutBoard(): DOMRect {
  return DOMRect.fromRect({ x: VIEWPORT.left, y: VIEWPORT.top, ...VIEWPORT });
}

function recordPointerCapture(pointerId: number): undefined {
  captured.push(pointerId);
  return undefined;
}

beforeAll(() => {
  Element.prototype.getBoundingClientRect = measureLaidOutBoard;
  Element.prototype.setPointerCapture = recordPointerCapture;
});

interface ProbeProps {
  readonly onTap: (tap: BoardTap) => void;
  readonly isMeasured: boolean;
}

function CameraProbe({ onTap, isMeasured }: ProbeProps) {
  const { viewport, measureRef } = useMeasuredViewport();
  const { visible, gestureHandlers } = useBoardCamera(BOUNDS, viewport, onTap);
  return (
    <svg
      role="group"
      data-visible={JSON.stringify(visible)}
      ref={isMeasured ? measureRef : undefined}
      {...gestureHandlers}
    />
  );
}

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function readVisible(): Bounds {
  return boundsSchema.parse(JSON.parse(document.querySelector('svg')?.dataset.visible ?? 'null'));
}

function dispatchPointer(type: string, client: Point, pointerId = 1): void {
  const event = new MouseEvent(type, { bubbles: true, clientX: client.x, clientY: client.y });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  act(() => {
    document.querySelector('svg')?.dispatchEvent(event);
  });
}

function turnWheel(client: Point): void {
  act(() => {
    document.querySelector('svg')?.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        deltaY: WHEEL_DELTA,
        clientX: client.x,
        clientY: client.y,
      }),
    );
  });
}

function renderProbe(isMeasured = false): ReturnType<typeof vi.fn<(tap: BoardTap) => void>> {
  const onTap = vi.fn<(tap: BoardTap) => void>();
  act(() => {
    stage.root?.render(<CameraProbe onTap={onTap} isMeasured={isMeasured} />);
  });
  return onTap;
}

const observed: { resize: (() => void) | null; disconnected: number } = {
  resize: null,
  disconnected: 0,
};

class RecordingResizeObserver {
  constructor(callback: () => void) {
    observed.resize = callback;
  }

  observe(): void {
    return undefined;
  }

  disconnect(): void {
    observed.disconnected += 1;
  }
}

// @FollowsBlueprint test-hook-probe
describe('useBoardCamera', () => {
  beforeEach(() => {
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
    captured.length = 0;
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    Element.prototype.getBoundingClientRect = measureLaidOutBoard;
    vi.unstubAllGlobals();
  });

  it('frames the whole board first, and reports a tap with where it fell, the box and the viewport', () => {
    const onTap = renderProbe();
    expect(readVisible()).toStrictEqual(BOUNDS);
    dispatchPointer('pointerdown', { x: 60, y: 80 }, 3);
    dispatchPointer('pointerup', { x: 60, y: 80 }, 3);
    expect(captured).toStrictEqual([3]);
    expect(onTap).toHaveBeenCalledExactlyOnceWith({
      client: { x: 60, y: 80 },
      visible: BOUNDS,
      viewport: VIEWPORT,
    });
  });

  it('zooms around the point under the wheel, then pans with a drag that taps nothing', () => {
    const onTap = renderProbe();
    const focus = { x: 60, y: 70 };
    turnWheel(focus);
    const zoomed = zoomAround(frameWholeBoard(BOUNDS), BOUNDS, VIEWPORT, {
      focus: clientToBoard(focus, BOUNDS, VIEWPORT),
      factor: readWheelFactor(WHEEL_DELTA),
    });
    expect(readVisible()).toStrictEqual(readVisibleBox(zoomed, BOUNDS));
    dispatchPointer('pointerdown', { x: 100, y: 100 });
    dispatchPointer('pointermove', { x: 130, y: 90 });
    dispatchPointer('pointerup', { x: 130, y: 90 });
    const panned = applyGestureStep(zoomed, BOUNDS, VIEWPORT, {
      kind: 'pan',
      shift: { x: 30, y: -10 },
    });
    expect(readVisible()).toStrictEqual(readVisibleBox(panned, BOUNDS));
    expect(readVisible()).not.toStrictEqual(readVisibleBox(zoomed, BOUNDS));
    expect(onTap).not.toHaveBeenCalled();
  });

  it('opens on the whole of its box once it measures the board', () => {
    renderProbe(true);
    expect(readVisible()).toStrictEqual(BOUNDS);
  });

  it('measures the board again when it resizes, and stops watching it once gone', () => {
    vi.stubGlobal('ResizeObserver', RecordingResizeObserver);
    observed.disconnected = 0;
    renderProbe(true);
    dispatchPointer('pointerdown', { x: 100, y: 100 });
    dispatchPointer('pointermove', { x: 900, y: 100 });
    dispatchPointer('pointerup', { x: 900, y: 100 });
    const before = readVisible();
    const wide = { left: 0, top: 0, width: 4000, height: 4000 };
    Element.prototype.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, ...wide });
    act(() => observed.resize?.());
    expect(readVisible()).toStrictEqual(
      readVisibleBox(
        settleCamera({ zoom: 1, centre: { x: before.left + 50, y: 50 } }, BOUNDS, wide),
        BOUNDS,
      ),
    );
    expect(readVisible()).not.toStrictEqual(before);
    act(() => stage.root?.render(<svg />));
    expect(observed.disconnected).toBe(1);
  });

  it('forgets a cancelled touch, so the next single touch is a tap again', () => {
    const onTap = renderProbe();
    dispatchPointer('pointerdown', { x: 50, y: 50 }, 2);
    dispatchPointer('pointercancel', { x: 50, y: 50 }, 2);
    dispatchPointer('pointerdown', { x: 40, y: 40 });
    dispatchPointer('pointerup', { x: 40, y: 40 });
    expect(onTap).toHaveBeenCalledOnce();
  });

  it('leaves without an error where nothing can watch the size of the board', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const onUncaughtError = vi.fn();
    const root = createRoot(document.createElement('div'), { onUncaughtError });
    act(() => root.render(<CameraProbe onTap={vi.fn()} isMeasured />));
    act(() => root.unmount());
    expect(onUncaughtError).not.toHaveBeenCalled();
  });
});
