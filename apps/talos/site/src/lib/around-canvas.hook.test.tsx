// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Neighbour } from '../components/organisms/around-layout.core';
import type { AroundDrawing } from './around-canvas.hook';
import { useAroundCanvas } from './around-canvas.hook';
import type { ClearZone } from './graph-forces.adapter';

const { graph, arrange } = vi.hoisted(() => {
  const options = new Map<string, unknown>();
  const containers: unknown[] = [];
  const chain: object = new Proxy(
    {},
    {
      get: (_target, name) => (value: unknown) => {
        options.set(String(name), value);
        return chain;
      },
    },
  );
  return { graph: { options, chain, containers }, arrange: vi.fn() };
});

vi.mock('force-graph', () => ({
  default: function FakeGraph(container: unknown) {
    graph.containers.push(container);
    return graph.chain;
  },
}));

vi.mock(import('./graph-forces.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  arrangeAroundCentre: arrange,
}));

function callOption(name: string, ...values: unknown[]): unknown {
  const option = graph.options.get(name);
  if (typeof option !== 'function') throw new TypeError(`no ${name}`);
  return Reflect.apply(option, undefined, values);
}

interface Stroke {
  readonly call: string;
  readonly values: readonly unknown[];
  readonly style: { readonly fillStyle?: unknown };
}

function buildContext() {
  const strokes: Stroke[] = [];
  const record =
    (call: string) =>
    (...values: unknown[]) => {
      const { beginPath, arc, fill, stroke, strokeText, fillText, ...shown } = context;
      strokes.push({ call, values, style: shown });
    };
  const context = {
    beginPath: record('beginPath'),
    arc: record('arc'),
    fill: record('fill'),
    stroke: record('stroke'),
    strokeText: record('strokeText'),
    fillText: record('fillText'),
  };
  return { context, strokes };
}

const ALICE: Neighbour = {
  id: 'alice',
  title: 'Alice Martin',
  type: 'personne',
  role: 'ami·e',
  dateLine: '',
  isClosed: false,
  closeness: null,
  degree: 1,
};
const PLACE = { x: 34, y: 0, angle: 0 };
const LABEL = { titleLines: ['Alice', 'Martin'], roleLines: ['ami·e'] };

function buildDrawing(): AroundDrawing {
  const ids = ['alice', 'closed', 'no-label', 'no-neighbour'];
  return {
    centreId: 'moi',
    pickedId: 'far-picked',
    degrees: new Map([['far', 4]]),
    placedById: new Map(ids.map((id) => [id, { ...PLACE, id }])),
    neighbourById: new Map(
      ['alice', 'closed', 'no-label', 'no-place'].map((id) => [
        id,
        { ...ALICE, id, isClosed: id === 'closed' },
      ]),
    ),
    layout: {
      placed: [],
      shownIds: new Set(['alice', 'closed']),
      totalCount: 4,
      closedCount: 1,
      clearRadius: 90,
      zoom: 1,
      labelById: new Map(['alice', 'closed', 'no-neighbour', 'no-place'].map((id) => [id, LABEL])),
    },
  };
}

function paint(node: { readonly id: string; readonly x?: number; readonly y?: number }): Stroke[] {
  const { context, strokes } = buildContext();
  callOption('nodeCanvasObject', { type: 'personne', ...node }, context, 2);
  return strokes;
}

function listCalls(strokes: readonly Stroke[]): string[] {
  return strokes.map((stroke) => stroke.call);
}

const resizes: (() => void)[] = [];
const observed: unknown[] = [];
const disconnect = vi.fn();
const getContext = vi.fn(() => null);
const ZONE: ClearZone = { radius: 90, shownIds: new Set() };

function attach() {
  const drawingRef = { current: buildDrawing() };
  const zoneRef = { current: ZONE };
  const hook = renderHook(({ zone }) => useAroundCanvas(drawingRef, zone), {
    initialProps: { zone: zoneRef },
  });
  const container = document.createElement('div');
  const size = { width: 375, height: 300 };
  Object.defineProperty(container, 'clientWidth', { get: () => size.width });
  Object.defineProperty(container, 'clientHeight', { get: () => size.height });
  document.body.append(container);
  const detachers: (() => void)[] = [];
  act(() => {
    detachers.push(hook.result.current.attachGraph(container));
  });
  const detach = (): void => {
    act(() => {
      for (const stop of detachers) stop();
    });
  };
  return { hook, container, size, detach, zoneRef };
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizes.push(callback);
      }
      observe(target: unknown): void {
        observed.push(target);
      }
      disconnect = disconnect;
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(getContext);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    if (!(element instanceof HTMLElement)) throw new TypeError('no style');
    const copy = document.createElement('i').style;
    copy.setProperty('color', element.style.color);
    return copy;
  });
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  graph.options.clear();
  graph.containers.length = 0;
  resizes.length = 0;
  observed.length = 0;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-hook-probe
describe('the canvas of the map', () => {
  it('starts without a graph nor a size, and measures its labels on a canvas', () => {
    const { result } = renderHook(() =>
      useAroundCanvas({ current: buildDrawing() }, { current: ZONE }),
    );
    expect(result.current.instance).toBeNull();
    expect(result.current.size).toEqual({ width: 0, height: 0 });
    expect(getContext).toHaveBeenCalledWith('2d');
    expect(result.current.measureText('Al', 'title')).toBeCloseTo(13.2);
  });

  it('draws a graph of the size of its container, and follows it', () => {
    const { hook, container, size } = attach();
    expect(graph.containers).toEqual([container]);
    expect(hook.result.current.instance).toBe(graph.chain);
    expect(Object.fromEntries(graph.options)).toMatchObject({
      width: 375,
      height: 300,
      backgroundColor: 'rgba(0,0,0,0)',
      nodeId: 'id',
    });
    expect(callOption('nodeLabel')).toBe('');
    expect(callOption('nodeCanvasObjectMode')).toBe('replace');
    expect(observed).toEqual([container]);
    size.width = 640;
    size.height = 400;
    act(() => {
      resizes[0]?.();
    });
    expect(hook.result.current.size).toEqual({ width: 640, height: 400 });
    expect(graph.options.get('width')).toBe(640);
    expect(graph.options.get('height')).toBe(400);
  });

  it('arranges the nodes around the zone of the moment', () => {
    const { zoneRef } = attach();
    const next: ClearZone = { radius: 120, shownIds: new Set() };
    zoneRef.current = next;
    const [host, readZone]: unknown[] = arrange.mock.calls[0] ?? [];
    expect(host).toBe(graph.chain);
    if (typeof readZone !== 'function') throw new TypeError('no zone');
    expect(Reflect.apply(readZone, undefined, [])).toBe(next);
  });

  it('attaches anew when it is given another zone', () => {
    const { hook } = attach();
    const first = hook.result.current.attachGraph;
    hook.rerender({ zone: { current: ZONE } });
    expect(hook.result.current.attachGraph).not.toBe(first);
  });

  it('leaves nothing behind once detached', () => {
    const { hook, container, detach } = attach();
    const probe = container.nextElementSibling;
    expect(probe instanceof HTMLElement && probe.hidden).toBe(true);
    detach();
    expect(container.nextElementSibling).toBeNull();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(graph.options.has('_destructor')).toBe(true);
    expect(hook.result.current.instance).toBeNull();
  });

  it('draws a link by what it joins, reading each colour of the theme once', () => {
    attach();
    const open = { source: 'moi', target: 'alice', isClosed: false };
    const closed = { source: 'moi', target: 'closed', isClosed: true };
    expect(callOption('linkColor', open)).toBe('var(--color-ink)');
    expect(callOption('linkColor', open)).toBe('var(--color-ink)');
    expect(window.getComputedStyle).toHaveBeenCalledOnce();
    expect(callOption('linkColor', closed)).toBe('var(--color-ink-faint)');
    expect(callOption('linkWidth', open)).toBe(1.6);
    expect(callOption('linkLineDash', open)).toBeNull();
    expect(callOption('linkLineDash', closed)).toEqual([3, 3]);
    expect(callOption('linkLineDash', closed)).not.toBe(callOption('linkLineDash', closed));
  });

  it('gives a node a target of 12 around it for a finger', () => {
    attach();
    const placed = buildContext();
    callOption('nodePointerAreaPaint', { id: 'alice', x: 5, y: 6 }, '#123456', placed.context);
    expect(listCalls(placed.strokes)).toEqual(['beginPath', 'arc', 'fill']);
    expect(placed.strokes[1]?.values).toEqual([5, 6, 12, 0, Math.PI * 2]);
    expect(placed.strokes[2]?.style).toEqual({ fillStyle: '#123456' });
    const unplaced = buildContext();
    callOption('nodePointerAreaPaint', { id: 'alice' }, '#123456', unplaced.context);
    expect(unplaced.strokes[1]?.values).toEqual([0, 0, 12, 0, Math.PI * 2]);
  });

  it('paints a far node small, faded and without a name', () => {
    attach();
    const strokes = paint({ id: 'far', x: 5, y: 6 });
    expect(listCalls(strokes)).toEqual(['beginPath', 'arc', 'fill']);
    expect(strokes[1]?.values).toEqual([5, 6, 2.6, 0, Math.PI * 2]);
    expect(strokes[2]?.style).toMatchObject({ globalAlpha: 0.16 });
    expect(paint({ id: 'unknown' })[1]?.values).toEqual([0, 0, 1.6, 0, Math.PI * 2]);
  });

  it('gives the canvas back its full opacity after a faded node', () => {
    attach();
    const { context } = buildContext();
    callOption('nodeCanvasObject', { id: 'far', type: 'personne' }, context, 1);
    expect(context).toMatchObject({ globalAlpha: 1 });
  });

  it('outlines the centre and the picked node', () => {
    attach();
    const strokes = paint({ id: 'moi' });
    expect(listCalls(strokes)).toEqual(['beginPath', 'arc', 'fill', 'stroke']);
    expect(strokes[1]?.values[2]).toBe(7);
    expect(strokes[3]?.style).toMatchObject({ strokeStyle: 'var(--color-ink)', lineWidth: 1.2 });
    expect(listCalls(paint({ id: 'far-picked' }))).toContain('stroke');
  });

  it('writes every line of a label, all the halos under all the letters', () => {
    attach();
    const strokes = paint({ id: 'alice', x: 34, y: 0 });
    const texts = strokes.slice(3);
    expect(texts.map((stroke) => [stroke.call, stroke.values[0]])).toEqual([
      ['strokeText', 'Alice'],
      ['strokeText', 'Martin'],
      ['strokeText', 'ami·e'],
      ['fillText', 'Alice'],
      ['fillText', 'Martin'],
      ['fillText', 'ami·e'],
    ]);
    const tops = [-3.3, -3.3 + 12.65 / 2, -3.3 + 12.65];
    texts.forEach((stroke, index) => {
      expect(stroke.values[1]).toBeCloseTo(34 + 4.5 + 2.5);
      expect(stroke.values[2]).toBeCloseTo(tops[index % 3] ?? Number.NaN);
      expect(stroke.style).toMatchObject({
        globalAlpha: 1,
        textAlign: 'left',
        textBaseline: 'top',
        lineWidth: 1.75,
        strokeStyle: 'var(--color-bg)',
        font: expect.stringMatching(index % 3 === 2 ? /^400 4.75px / : /^600 5.5px /),
      });
    });
    expect(texts.slice(3).map((stroke) => stroke.style.fillStyle)).toEqual([
      'var(--color-ink)',
      'var(--color-ink)',
      'var(--color-ink-muted)',
    ]);
    const closed = paint({ id: 'closed', x: 34, y: 0 });
    expect(closed[6]?.style.fillStyle).toBe('var(--color-ink-faint)');
  });

  it.each(['no-label', 'no-neighbour', 'no-place'])('paints a node with %s as a point', (id) => {
    attach();
    expect(listCalls(paint({ id }))).toEqual(['beginPath', 'arc', 'fill']);
  });
});
