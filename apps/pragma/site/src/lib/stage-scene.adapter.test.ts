// @vitest-environment jsdom
import { STAGE_OBJECTS } from '@domain/stage-plot.core';
import type { PerspectiveCamera } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StageScenery } from './stage-interaction.core';
import {
  openStageScene,
  STAGE_CONTROLS_ATTRIBUTE,
  STAGE_LABEL_ATTRIBUTE,
  STAGE_LABEL_PINNED_ATTRIBUTE,
  type StageControl,
} from './stage-scene.adapter';

const renderer = vi.hoisted(() => ({
  open: vi.fn(),
  shadowMap: { enabled: false },
  render: vi.fn((_scene: unknown, camera: PerspectiveCamera) => camera.updateMatrixWorld()),
  dispose: vi.fn(),
  forceContextLoss: vi.fn(),
  setSize: vi.fn(),
  setPixelRatio: vi.fn(),
}));

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    shadowMap = renderer.shadowMap;
    constructor(options: unknown) {
      renderer.open(options);
    }
    render = renderer.render;
    dispose = renderer.dispose;
    forceContextLoss = renderer.forceContextLoss;
    setSize = renderer.setSize;
    setPixelRatio = renderer.setPixelRatio;
  },
}));

const SCENERY: StageScenery = {
  selected: null,
  litObjects: null,
  listedObjects: STAGE_OBJECTS,
  areCablesShown: true,
  areMusiciansShown: true,
  isBriefVisit: false,
};
const WIDTH = 800;
const HEIGHT = 500;

function addLabel(host: HTMLElement, name: string, isPinned = false): HTMLElement {
  const label = document.createElement('span');
  label.setAttribute(STAGE_LABEL_ATTRIBUTE, name);
  if (isPinned) label.setAttribute(STAGE_LABEL_PINNED_ATTRIBUTE, '');
  host.append(label);
  return label;
}

describe('openStageScene', () => {
  const observeSize = vi.fn();
  const stopObservingSize = vi.fn();
  const onPick = vi.fn();
  let host: HTMLElement;
  let canvas: HTMLCanvasElement;
  let stage: StageControl;
  let frames: FrameRequestCallback[];
  let now: number;
  let hostSize: { width: number; height: number };
  let refit: () => void;

  function drawFrames(): void {
    now += 1000;
    for (const frame of frames.splice(0)) frame(now);
  }

  function readEye(): string[] {
    drawFrames();
    const eye = renderer.render.mock.lastCall?.[1].position.toArray() ?? [];
    return eye.map((share) => share.toFixed(6));
  }

  function point(type: string, clientX: number, clientY: number, pointerType = 'mouse'): void {
    canvas.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerType }));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    frames = [];
    now = 0;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(onResize: () => void) {
          refit = onResize;
        }
        observe = observeSize;
        disconnect = stopObservingSize;
      },
    );
    host = document.createElement('div');
    hostSize = { width: WIDTH, height: HEIGHT };
    Object.defineProperty(host, 'clientWidth', { get: () => hostSize.width });
    Object.defineProperty(host, 'clientHeight', { get: () => hostSize.height });
    stage = openStageScene(host, onPick);
    canvas = host.querySelector('canvas') ?? document.createElement('canvas');
    canvas.setPointerCapture = vi.fn();
    canvas.releasePointerCapture = vi.fn();
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, WIDTH, HEIGHT));
    drawFrames();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fits its host and draws once per request', () => {
    expect(renderer.setSize).toHaveBeenCalledWith(WIDTH, HEIGHT);
    expect(observeSize).toHaveBeenCalledWith(host);
    expect(renderer.open).toHaveBeenCalledExactlyOnceWith({ antialias: true });
    expect(renderer.setPixelRatio).toHaveBeenCalledWith(1);
    expect(renderer.shadowMap.enabled).toBe(true);
    expect(renderer.render.mock.lastCall?.[1]).toMatchObject({ aspect: WIDTH / HEIGHT });
    expect(renderer.render).toHaveBeenCalledOnce();
    stage.show(SCENERY);
    stage.show(SCENERY);
    frames.splice(1);
    drawFrames();
    expect(renderer.render).toHaveBeenCalledTimes(2);
  });

  it('keeps its last size while its host is hidden, so a flight still frames its object', () => {
    hostSize = { width: 0, height: 0 };
    refit();
    hostSize = { width: 400, height: 0 };
    refit();
    expect(renderer.setSize).toHaveBeenLastCalledWith(WIDTH, HEIGHT);
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(renderer.render.mock.lastCall?.[1]).toMatchObject({ aspect: WIDTH / HEIGHT });
    hostSize = { width: 400, height: 200 };
    refit();
    expect(renderer.setSize).toHaveBeenLastCalledWith(400, 200);
  });

  it('frames the object and the view it shows again when its host changes shape', () => {
    stage.show({ ...SCENERY, selected: 'guitar-amp' });
    drawFrames();
    const readEyeHeight = (): number | undefined => {
      drawFrames();
      return renderer.render.mock.lastCall?.[1].position.y;
    };
    const objectEyeHeight = readEyeHeight();
    hostSize = { width: HEIGHT / 2, height: HEIGHT };
    refit();
    expect(readEyeHeight()).toBeGreaterThan(Number(objectEyeHeight));
    stage.fly('top');
    drawFrames();
    expect(readEyeHeight()).toBeCloseTo((9 * 1.55) / 0.5);
    hostSize = { width: WIDTH, height: HEIGHT };
    refit();
    expect(readEyeHeight()).toBeCloseTo(9);
  });

  it('puts each name over its object, and hides a name with no object', () => {
    const consoleLabel = addLabel(host, 'console');
    const unknown = addLabel(host, 'nothing');
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(consoleLabel.style.visibility).toBe('visible');
    expect(consoleLabel.style.transform).toMatch(/^translate\(/);
    expect(unknown.style.visibility).toBe('hidden');
  });

  it('hides a name under the notch, and brings the pinned one down', () => {
    const plain = addLabel(host, 'console');
    const pinned = addLabel(host, 'console', true);
    host.style.paddingTop = '300px';
    document.body.append(host);
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(plain.style.visibility).toBe('hidden');
    expect(pinned.style.transform).toMatch(/ 306px\)$/);
    host.remove();
  });

  it.each([
    ['paddingLeft', '420px', 'translate(422px, 178.59px)'],
    ['paddingRight', '420px', 'translate(378px, 178.59px)'],
    ['paddingBottom', '400px', 'translate(400px, 94px)'],
  ] as const)('keeps the pinned name off %s', (side, inset, place) => {
    const pinned = addLabel(host, 'console', true);
    host.style[side] = inset;
    document.body.append(host);
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(pinned.style.transform).toBe(place);
    host.remove();
  });

  it('moves the pinned name off a button, and hides the others under it', () => {
    const region = document.createElement('div');
    const controls = document.createElement('div');
    controls.setAttribute(STAGE_CONTROLS_ATTRIBUTE, '');
    const button = document.createElement('button');
    controls.append(button);
    region.append(host, controls);
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 100, WIDTH, HEIGHT));
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(440, 270, 20, 40));
    const plain = addLabel(host, 'console');
    const pinned = addLabel(host, 'console', true);
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(plain.style.visibility).toBe('hidden');
    expect(pinned.style.transform).toBe('translate(400px, 166px)');
  });

  it.each([
    ['ends before', new DOMRect(350, 270, 20, 40)],
    ['ends above', new DOMRect(440, 180, 20, 40)],
  ])('keeps a name that a button %s', (_place, box) => {
    const region = document.createElement('div');
    const controls = document.createElement('div');
    controls.setAttribute(STAGE_CONTROLS_ATTRIBUTE, '');
    const button = document.createElement('button');
    controls.append(button);
    region.append(host, controls);
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 100, WIDTH, HEIGHT));
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(box);
    const plain = addLabel(host, 'console');
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect(plain.style.visibility).toBe('visible');
  });

  it('comes back from a brief visit to the view it had, and to no other visit', () => {
    stage.fly('top');
    const before = readEye();
    stage.show({ ...SCENERY, selected: 'console', isBriefVisit: true });
    expect(readEye()).not.toEqual(before);
    stage.show({ ...SCENERY, selected: 'guitar-amp', isBriefVisit: true });
    readEye();
    stage.show(SCENERY);
    expect(readEye()).toEqual(before);
    stage.show({ ...SCENERY, selected: 'console' });
    const chosen = readEye();
    expect(chosen).not.toEqual(before);
    stage.show(SCENERY);
    expect(readEye()).toEqual(chosen);
  });

  it('backs off on a narrow frame until the subject of the view is whole', () => {
    stage.fly('bass');
    const wideEye = readEye();
    hostSize = { width: HEIGHT / 2, height: HEIGHT };
    refit();
    expect(Number(readEye()[1])).toBeGreaterThan(Number(wideEye[1]));
  });

  it('keeps the pinned name even when another holds its place', () => {
    const first = addLabel(host, 'console');
    const pinned = addLabel(host, 'console', true);
    stage.show({ ...SCENERY, selected: 'console' });
    drawFrames();
    expect([first, pinned].map((label) => label.style.visibility)).toEqual(['visible', 'visible']);
  });

  it('picks the object in the middle of the view it flew to', () => {
    stage.show({ ...SCENERY, selected: 'guitar-amp' });
    drawFrames();
    point('pointerdown', WIDTH / 2, HEIGHT / 2);
    point('pointerup', WIDTH / 2, HEIGHT / 2);
    expect(onPick).toHaveBeenCalledExactlyOnceWith('guitar-amp');
  });

  it('turns the stage without picking when the finger moves', () => {
    stage.show({ ...SCENERY, selected: 'guitar-amp' });
    drawFrames();
    point('pointerdown', WIDTH / 2 - 60, HEIGHT / 2);
    point('pointerup', WIDTH / 2, HEIGHT / 2);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('flies to a view', () => {
    stage.fly('top');
    drawFrames();
    expect(renderer.render.mock.lastCall?.[1]).toMatchObject({ position: { y: 9 } });
  });

  it('picks nothing after a drag, nor in the empty room', () => {
    point('pointerdown', 10, 10);
    point('pointerup', 90, 10);
    point('pointerdown', 1, 1);
    point('pointerup', 1, 1);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('shows what can be clicked under the mouse only', () => {
    stage.show({ ...SCENERY, selected: 'guitar-amp' });
    drawFrames();
    point('pointermove', WIDTH / 2, HEIGHT / 2, 'touch');
    expect(canvas.style.cursor).not.toBe('pointer');
    point('pointermove', WIDTH / 2, HEIGHT / 2);
    expect(canvas.style.cursor).toBe('pointer');
    stage.fly('audience');
    drawFrames();
    point('pointermove', 1, 1);
    expect(canvas.style.cursor).toBe('grab');
  });

  it('gives everything back when closed', () => {
    stage.show(SCENERY);
    stage.close();
    expect(window.cancelAnimationFrame).toHaveBeenCalledOnce();
    expect(renderer.dispose).toHaveBeenCalledOnce();
    expect(stopObservingSize).toHaveBeenCalledOnce();
    expect(renderer.forceContextLoss).toHaveBeenCalledOnce();
    expect(host.querySelector('canvas')).toBeNull();
  });

  it('closes between two frames', () => {
    drawFrames();
    drawFrames();
    stage.close();
    expect(window.cancelAnimationFrame).not.toHaveBeenCalled();
  });
});
