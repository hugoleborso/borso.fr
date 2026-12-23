// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIPPED_ATTRIBUTE, TOO_WIDE_ATTRIBUTE, trackClippedText } from './clipped-text.adapter';

function buildText(heights: { scroll: number; client: number }): HTMLElement {
  const element = document.createElement('div');
  element.append(document.createElement('p'));
  Object.defineProperty(element, 'scrollHeight', { get: () => heights.scroll });
  Object.defineProperty(element, 'clientHeight', { get: () => heights.client });
  return element;
}

function mockLineRects(rects: Record<string, DOMRect[]>): void {
  vi.spyOn(document, 'createRange').mockImplementation(() => {
    const range = new Range();
    return Object.assign(range, {
      getClientRects: () => Object.assign(rects[range.toString()] ?? [], { item: () => null }),
    });
  });
}

const observed: Element[] = [];
const callbacks: (() => void)[] = [];
const disconnect = vi.fn();

beforeEach(() => {
  observed.length = 0;
  callbacks.length = 0;
  disconnect.mockClear();
  Object.defineProperty(document, 'fonts', { value: new EventTarget(), configurable: true });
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
  Reflect.deleteProperty(document, 'fonts');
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
    mockLineRects({
      Un: [new DOMRect(0, 1004, 50, 20), new DOMRect(0, 1032, 50, 20)],
      Deux: [new DOMRect(0, 1088, 50, 20), new DOMRect(50, 1090, 50, 6)],
    });
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px 0px 48px)');
  });

  it('never ends on an empty line, nor on a line of spaces', () => {
    const element = buildText({ scroll: 400, client: 100 });
    element.replaceChildren('Un mot\n\n   \n  Deux\n');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 1000, 300, 100));
    mockLineRects({
      'Un mot': [new DOMRect(0, 1004, 50, 20)],
      Deux: [new DOMRect(0, 1088, 50, 20)],
      'Un mot\n\n   \n  Deux\n': [new DOMRect(0, 1056, 30, 20)],
      '   ': [new DOMRect(0, 1056, 30, 20)],
    });
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px 0px 76px)');
  });

  it.each(['blockquote', 'pre'])('shows a %s that fits down to the bottom of its box', (tag) => {
    const element = buildText({ scroll: 400, client: 100 });
    const box = document.createElement(tag);
    box.append('Un');
    element.replaceChildren(box, 'Deux');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 1000, 300, 100));
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 1004, 300, 44));
    mockLineRects({
      Un: [new DOMRect(0, 1016, 50, 20)],
      Deux: [new DOMRect(0, 1088, 50, 20)],
    });
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px 0px 52px)');
  });

  it('marks a table while its whole words do not fit, so only that one breaks them', () => {
    const element = buildText({ scroll: 100, client: 100 });
    const table = document.createElement('table');
    const widths = { scroll: 302 };
    Object.defineProperty(table, 'scrollWidth', {
      get: () => (table.hasAttribute(TOO_WIDE_ATTRIBUTE) ? 301 : widths.scroll),
    });
    Object.defineProperty(table, 'clientWidth', { value: 301 });
    element.append(table);
    trackClippedText(element);
    expect(table.hasAttribute(TOO_WIDE_ATTRIBUTE)).toBe(true);
    callbacks[0]?.();
    expect(table.hasAttribute(TOO_WIDE_ATTRIBUTE)).toBe(true);
    widths.scroll = 301;
    callbacks[0]?.();
    expect(table.hasAttribute(TOO_WIDE_ATTRIBUTE)).toBe(false);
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

  it('measures again once the fonts have loaded, until it is detached', () => {
    const heights = { scroll: 300, client: 300 };
    const element = buildText(heights);
    mockLineRects({});
    const stop = trackClippedText(element);
    heights.scroll = 400;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(true);
    stop?.();
    heights.scroll = 300;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(element.hasAttribute(CLIPPED_ATTRIBUTE)).toBe(true);
  });

  it('takes the focus away from the links the cut hides, and gives it back with the room', () => {
    const heights = { scroll: 400, client: 100 };
    const element = buildText(heights);
    const [shown, hidden, undrawn] = [1072, 1073, null].map((bottom) => {
      const link = document.createElement('a');
      if (bottom !== null) {
        const rects = [new DOMRect(0, bottom - 20, 50, 20), new DOMRect(0, bottom + 8, 50, 20)];
        vi.spyOn(link, 'getClientRects').mockReturnValue(
          Object.assign(rects, { item: () => null }),
        );
      }
      return link;
    });
    element.replaceChildren('Un', ...[shown, hidden, undrawn].flatMap((link) => link ?? []));
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 1000, 300, 100));
    mockLineRects({ Un: [new DOMRect(0, 1052, 50, 20), new DOMRect(0, 1088, 50, 20)] });
    trackClippedText(element);
    expect(element.style.clipPath).toBe('inset(0px 0px 28px)');
    expect([shown, hidden, undrawn].map((link) => link?.hasAttribute('inert'))).toEqual([
      false,
      true,
      false,
    ]);
    heights.client = 400;
    callbacks[0]?.();
    expect(hidden?.hasAttribute('inert')).toBe(false);
  });
});
