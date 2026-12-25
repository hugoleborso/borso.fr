// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { measureTextWidth, watchTextRoom } from './text-room.adapter';

const NATIVE_GET_CONTEXT = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  'getContext',
);

function stubCanvas(context: object | null) {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: (kind: string) => (kind === '2d' ? context : null),
    configurable: true,
  });
}

function writeElement(textTransform: string): HTMLElement {
  const element = document.createElement('span');
  element.style.font = '700 11px monospace';
  element.style.textTransform = textTransform;
  document.body.append(element);
  return element;
}

// @FollowsBlueprint test-jsdom-gap-stub
describe('text-room.adapter', () => {
  const fonts = new EventTarget();
  const watcher = { observe: vi.fn(), disconnect: vi.fn() };

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = watcher.observe;
        disconnect = watcher.disconnect;
      },
    );
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { ...NATIVE_GET_CONTEXT });
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
    document.body.replaceChildren();
  });

  it('watches the size of the element and the arrival of a font, until it stops', () => {
    const element = document.createElement('ol');
    const onChange = vi.fn();
    const stop = watchTextRoom(element, onChange);
    expect(watcher.observe).toHaveBeenCalledWith(element);
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(watcher.disconnect).toHaveBeenCalledTimes(1);
  });

  it('measures a text in the weight, size and family of its element, whose shorthand is empty on tabular figures', () => {
    const context = {
      font: '',
      measureText: vi.fn((text: string) => ({ width: text.length * 6.6 })),
    };
    stubCanvas(context);
    expect(measureTextWidth('Pont', writeElement('none'))).toBe(26.40625);
    expect(context.font).toBe('700 11px monospace');
    expect(context.measureText).toHaveBeenLastCalledWith('Pont');
  });

  it('measures the capitals of a text drawn in capitals', () => {
    const context = {
      font: '',
      measureText: vi.fn((text: string) => ({ width: text.length })),
    };
    stubCanvas(context);
    measureTextWidth('Pont', writeElement('uppercase'));
    expect(context.measureText).toHaveBeenLastCalledWith('PONT');
  });

  it('finds no room where the browser draws no canvas', () => {
    stubCanvas(null);
    expect(measureTextWidth('Pont', writeElement('none'))).toBe(Infinity);
  });
});
