import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitName } from './name-fit.adapter';

const resizeCallbacks: (() => void)[] = [];
const observe = vi.fn();
const disconnect = vi.fn();
const fontSet = new EventTarget();

function drawName(width: number): HTMLElement {
  const row = document.createElement('p');
  const name = document.createElement('span');
  row.style.fontSize = '20px';
  row.append(name);
  document.body.append(row);
  vi.spyOn(name, 'scrollWidth', 'get').mockReturnValue(width);
  return name;
}

function giveRoom(name: HTMLElement, room: number): void {
  vi.spyOn(name, 'clientWidth', 'get').mockReturnValue(room);
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback);
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
  Object.defineProperty(document, 'fonts', { configurable: true, value: fontSet });
});

afterEach(() => {
  resizeCallbacks.length = 0;
  document.body.replaceChildren();
  Reflect.deleteProperty(document, 'fonts');
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('fitName', () => {
  it('leaves a name that fits as it is', () => {
    const name = drawName(90);
    giveRoom(name, 100);
    fitName(name);
    expect(name.style.fontSize).toBe('');
  });

  it('shrinks a name too wide for its room, even where nothing can watch it', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const name = drawName(125);
    giveRoom(name, 101);
    expect(fitName(name)).toBeUndefined();
    expect(name.style.fontSize).toBe('16px');
  });

  it('fits the name again when its row or its own room changes width', () => {
    const name = drawName(125);
    giveRoom(name, 101);
    fitName(name);
    expect(observe.mock.calls).toEqual([[name.parentElement], [name]]);
    giveRoom(name, 125);
    for (const callback of resizeCallbacks) callback();
    expect(name.style.fontSize).toBe('');
  });

  it('fits the name again once its font is there, until it leaves the page', () => {
    const name = drawName(125);
    giveRoom(name, 125);
    const release = fitName(name);
    giveRoom(name, 101);
    fontSet.dispatchEvent(new Event('loadingdone'));
    expect(name.style.fontSize).toBe('16px');

    release?.();
    giveRoom(name, 125);
    fontSet.dispatchEvent(new Event('loadingdone'));
    expect(name.style.fontSize).toBe('16px');
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('does nothing for a name that has no row', () => {
    expect(fitName(null)).toBeUndefined();
    expect(fitName(document.createElement('span'))).toBeUndefined();
  });
});
