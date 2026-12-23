import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openStageCamera, type StageCamera } from './stage-camera.adapter';

const SIGHT = { eye: { x: 1, y: 2, z: 3 }, target: { x: 1, y: 1, z: 0 } };
const lookFromAspect = (aspect: number): typeof SIGHT => ({
  ...SIGHT,
  eye: { ...SIGHT.eye, z: 3 * aspect },
});

function press(key: string, options: KeyboardEventInit = {}, target: EventTarget = window): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }),
  );
}

describe('openStageCamera', () => {
  const requestRender = vi.fn();
  let stage: StageCamera;
  let canvas: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    canvas = document.createElement('div');
    document.body.append(canvas);
    stage = openStageCamera(canvas, requestRender);
    requestRender.mockClear();
  });
  afterEach(() => {
    stage.close();
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('flies to a sight and lands on it', () => {
    stage.flyTo(lookFromAspect);
    expect(requestRender).toHaveBeenCalled();
    stage.advance(1000);
    expect(stage.camera.position.z).not.toBeCloseTo(3);
    stage.advance(2000);
    expect(stage.camera.position.toArray()).toEqual([1, 2, 3]);
    requestRender.mockClear();
    stage.advance(2100);
    stage.advance(2200);
    expect(requestRender).not.toHaveBeenCalled();
  });

  it('cuts straight there for who asked for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    stage.flyTo(lookFromAspect);
    stage.advance(1000);
    expect(stage.camera.position.toArray()).toEqual([1, 2, 3]);
  });

  it('gives up the flight when a hand takes the stage', () => {
    const before = stage.camera.position.toArray();
    canvas.setPointerCapture = vi.fn();
    stage.flyTo(lookFromAspect);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, button: 0 }));
    stage.advance(1000);
    stage.advance(3000);
    expect(stage.camera.position.toArray()).toEqual(before);
  });

  it('walks while an arrow is held, faster with shift', () => {
    const start = stage.camera.position.z;
    press('ArrowUp');
    stage.advance(1000);
    stage.advance(1040);
    const walked = stage.camera.position.z;
    expect(start - walked).toBeCloseTo(0.1, 2);
    press('ArrowUp', { shiftKey: true });
    stage.advance(1080);
    expect(walked - stage.camera.position.z).toBeGreaterThan(0.1);
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' }));
    const stopped = stage.camera.position.z;
    stage.advance(1120);
    expect(stage.camera.position.z).toBeCloseTo(stopped);
  });

  it('stops walking when the window loses focus', () => {
    press('ArrowUp');
    window.dispatchEvent(new Event('blur'));
    const before = stage.camera.position.z;
    stage.advance(1000);
    expect(stage.camera.position.z).toBeCloseTo(before);
  });

  it('leaves the arrows to a field', () => {
    const field = document.createElement('input');
    document.body.append(field);
    press('ArrowUp', {}, field);
    press('ArrowUp', { metaKey: true });
    press('ArrowUp', { ctrlKey: true });
    press('ArrowUp', { altKey: true });
    const before = stage.camera.position.z;
    stage.advance(1000);
    expect(stage.camera.position.z).toBeCloseTo(before);
  });

  it('fits the frame', () => {
    stage.resize(2);
    expect(stage.camera.aspect).toBe(2);
  });

  it('frames what it flew to again when the frame changes', () => {
    stage.flyTo(lookFromAspect);
    stage.advance(1000);
    stage.advance(3000);
    stage.resize(2);
    expect(stage.camera.position.z).toBeCloseTo(6);
    stage.resize(1);
    expect(stage.camera.position.z).toBeCloseTo(3);
  });

  it('lands where the new frame asks when it changes during the flight', () => {
    stage.flyTo(lookFromAspect);
    stage.advance(1000);
    const before = stage.camera.position.toArray();
    stage.resize(2);
    expect(stage.camera.position.toArray()).toEqual(before);
    stage.advance(3000);
    expect(stage.camera.position.z).toBeCloseTo(6);
  });

  it('stays where a hand or the arrows left it when the frame changes', () => {
    stage.flyTo(lookFromAspect);
    stage.advance(1000);
    stage.advance(3000);
    canvas.setPointerCapture = vi.fn();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, button: 0 }));
    stage.resize(2);
    expect(stage.camera.position.toArray()).toEqual([1, 2, 3]);
    stage.flyTo(lookFromAspect);
    stage.advance(4000);
    stage.advance(6000);
    press('ArrowUp');
    stage.resize(1);
    expect(stage.camera.position.z).toBeCloseTo(6);
  });

  it('leaves the arrows to a tab, and takes them from a plain button', () => {
    const tab = document.createElement('button');
    document.body.append(tab);
    press('ArrowUp', {}, tab);
    expect(requestRender).toHaveBeenCalledOnce();
    tab.setAttribute('role', 'tab');
    press('ArrowUp', {}, tab);
    expect(requestRender).toHaveBeenCalledOnce();
  });

  it('leaves the arrows to a control inside a dialog', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const confirm = document.createElement('button');
    dialog.append(confirm);
    document.body.append(dialog);
    press('ArrowUp', {}, confirm);
    expect(requestRender).not.toHaveBeenCalled();
  });

  it('asks for a frame when a hand turns the stage', () => {
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    stage.advance(1000);
    expect(requestRender).toHaveBeenCalled();
  });

  it('stops listening once closed', () => {
    const listened = vi.spyOn(window, 'addEventListener');
    const closed = openStageCamera(canvas, requestRender);
    const options = listened.mock.calls.map((call) => call[2]);
    expect(options).toEqual([
      { signal: expect.any(AbortSignal) },
      { signal: expect.any(AbortSignal) },
      { signal: expect.any(AbortSignal) },
    ]);
    listened.mockRestore();
    closed.close();
    stage.close();
    press('ArrowUp');
    expect(requestRender).not.toHaveBeenCalled();
  });
});
