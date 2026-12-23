// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIPPED_ATTRIBUTE, trackClippedText } from './clipped-text.adapter';

function buildText(heights: { scroll: number; client: number }): HTMLElement {
  const element = document.createElement('div');
  element.append(document.createElement('p'));
  Object.defineProperty(element, 'scrollHeight', { get: () => heights.scroll });
  Object.defineProperty(element, 'clientHeight', { get: () => heights.client });
  return element;
}

const observed: Element[] = [];
const callbacks: (() => void)[] = [];
const disconnect = vi.fn();

beforeEach(() => {
  observed.length = 0;
  callbacks.length = 0;
  disconnect.mockClear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(target: Element): void {
        observed.push(target);
      }
      disconnect = disconnect;
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-pure-unit
describe('trackClippedText', () => {
  it('ignores the detach call', () => {
    expect(trackClippedText(null)).toBeUndefined();
  });

  it('marks a text taller than its frame', () => {
    const element = buildText({ scroll: 302, client: 300 });
    trackClippedText(element);
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(true);
  });

  it('leaves a text that fits, one rounded pixel included', () => {
    const element = buildText({ scroll: 301, client: 300 });
    trackClippedText(element);
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(false);
  });

  it('cuts the text above the first line its frame would slice', () => {
    const element = buildText({ scroll: 400, client: 100 });
    element.replaceChildren('Un', document.createElement('br'), 'Deux');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 1000, 300, 100));
    const rects: Record<string, DOMRect[]> = {
      Un: [new DOMRect(0, 1004, 50, 20), new DOMRect(0, 1032, 50, 20)],
      Deux: [new DOMRect(0, 1088, 50, 20), new DOMRect(50, 1090, 50, 6)],
    };
    vi.spyOn(document, 'createRange').mockImplementation(() => {
      const range = new Range();
      return Object.assign(range, {
        getClientRects: () => Object.assign(rects[range.toString()] ?? [], { item: () => null }),
      });
    });
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px 0px 48px)');
  });

  it('counts the room its own hint takes, and drops the cut once the text fits', () => {
    const heights = { scroll: 340, client: 300 };
    const element = buildText(heights);
    const frame = document.createElement('div');
    const hint = document.createElement('button');
    frame.setAttribute('data-long-text', '');
    hint.setAttribute('data-read-all', '');
    frame.append(element, hint);
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px)');
    Object.defineProperty(hint, 'offsetHeight', { value: 40 });
    callbacks[0]?.();
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(false);
    expect(element.style.clipPath).toBe('');
  });

  it('measures again when the frame or the text changes size, until it is detached', () => {
    const heights = { scroll: 400, client: 300 };
    const element = buildText(heights);
    const stop = trackClippedText(element);
    expect(observed).toEqual([element, element.firstElementChild]);
    heights.client = 400;
    callbacks[0]?.();
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(false);
    stop?.();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
