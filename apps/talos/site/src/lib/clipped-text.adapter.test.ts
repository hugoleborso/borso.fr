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
