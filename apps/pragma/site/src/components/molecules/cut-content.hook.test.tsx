// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useIsContentCut } from './cut-content.hook';
import { isCutSideways } from './cut-content.utils';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const VIEW_WIDTH_PX = 120;
const FITTING_WIDTH_PX = 100;
const CUT_WIDTH_PX = 240;

const observedElements = new Set<Element>();
const liveObservers = new Set<FakeResizeObserver>();

class FakeResizeObserver implements ResizeObserver {
  private readonly onResize: ResizeObserverCallback;

  constructor(onResize: ResizeObserverCallback) {
    this.onResize = onResize;
  }

  observe(target: Element): void {
    observedElements.add(target);
    liveObservers.add(this);
  }

  unobserve(target: Element): void {
    observedElements.delete(target);
  }

  disconnect(): void {
    liveObservers.delete(this);
    observedElements.clear();
  }

  fire(): void {
    this.onResize([], this);
  }
}

function notifyObservers(): void {
  for (const observer of liveObservers) observer.fire();
}

function rowOf(contentWidth: number): HTMLElement {
  const row = document.createElement('div');
  row.append(document.createElement('span'));
  Object.defineProperty(row, 'clientWidth', { value: VIEW_WIDTH_PX });
  fillTo(row, contentWidth);
  return row;
}

function fillTo(row: HTMLElement, contentWidth: number): void {
  Object.defineProperty(row, 'scrollWidth', { value: contentWidth, configurable: true });
}

function giveBackWidth(row: HTMLElement): void {
  Object.defineProperty(row, 'scrollWidth', {
    get: () => (row.style.paddingRight === '0px' ? FITTING_WIDTH_PX : CUT_WIDTH_PX),
  });
}

function Probe({
  element,
  sink,
}: {
  element: HTMLElement | null;
  sink: (isCut: boolean) => void;
}): null {
  sink(useIsContentCut(element, isCutSideways));
  return null;
}

// @FollowsBlueprint test-hook-probe
describe('useIsContentCut', () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalResizeObserver: PropertyDescriptor | undefined;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    originalResizeObserver = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: FakeResizeObserver,
      configurable: true,
      writable: true,
    });
    observedElements.clear();
    liveObservers.clear();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    if (originalResizeObserver === undefined) {
      Reflect.deleteProperty(globalThis, 'ResizeObserver');
      return;
    }
    Object.defineProperty(globalThis, 'ResizeObserver', originalResizeObserver);
  });

  function probe(element: HTMLElement | null): boolean[] {
    const answers: boolean[] = [];
    act(() => root.render(<Probe element={element} sink={(isCut) => answers.push(isCut)} />));
    return answers;
  }

  it('reads nothing as cut before an element exists', () => {
    expect(probe(null).at(-1)).toBe(false);
    expect(observedElements.size).toBe(0);
  });

  it('reads a row its content outgrows as cut on the first render', () => {
    expect(probe(rowOf(CUT_WIDTH_PX)).at(-1)).toBe(true);
    expect(probe(rowOf(FITTING_WIDTH_PX)).at(-1)).toBe(false);
  });

  it('watches the content as well as the row, and answers again when either is resized', () => {
    const row = rowOf(FITTING_WIDTH_PX);
    const answers = probe(row);
    expect([...observedElements]).toEqual([row, ...row.children]);
    fillTo(row, CUT_WIDTH_PX);
    act(() => notifyObservers());
    expect(answers.at(-1)).toBe(true);
  });

  it('watches the new row once the element changes', () => {
    probe(rowOf(FITTING_WIDTH_PX));
    const next = rowOf(CUT_WIDTH_PX);
    probe(next);
    expect(observedElements.has(next)).toBe(true);
  });

  it('measures a row without the room it keeps on its right, then gives that room back', () => {
    const row = rowOf(CUT_WIDTH_PX);
    giveBackWidth(row);
    expect(probe(row).at(-1)).toBe(false);
    expect(row.style.paddingRight).toBe('');
  });

  it('says it measures while it measures, so a style can put aside what a cut row draws beside it', () => {
    const row = rowOf(CUT_WIDTH_PX);
    Object.defineProperty(row, 'scrollWidth', {
      get: () => (row.dataset.measured === '' ? FITTING_WIDTH_PX : CUT_WIDTH_PX),
    });
    expect(probe(row).at(-1)).toBe(false);
    expect(row.dataset.measured).toBeUndefined();
  });

  it('answers again once a font has loaded', () => {
    const row = rowOf(CUT_WIDTH_PX);
    const answers = probe(row);
    fillTo(row, FITTING_WIDTH_PX);
    act(() => void document.fonts.dispatchEvent(new Event('loadingdone')));
    expect(answers.at(-1)).toBe(false);
  });

  it('stops listening to the fonts once the last reader goes away', () => {
    let measureCount = 0;
    const row = rowOf(CUT_WIDTH_PX);
    probe(row);
    act(() => root.render(<span />));
    Object.defineProperty(row, 'scrollWidth', { get: () => (measureCount += 1) });
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(measureCount).toBe(0);
  });

  it('stops observing once the last reader goes away', () => {
    probe(rowOf(CUT_WIDTH_PX));
    act(() => root.render(<span />));
    expect(observedElements.size).toBe(0);
  });
});
