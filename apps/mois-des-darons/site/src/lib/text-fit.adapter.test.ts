import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitText } from './text-fit.adapter';

const LETTER_WIDTH = 0.5;

interface Room {
  readonly width: number;
  readonly height: number;
}

function write(letters: number, { width, height }: Room): HTMLElement {
  const box = document.createElement('div');
  const text = document.createElement('p');
  box.append(text);
  document.body.append(box);
  const readSize = () => Number.parseFloat(text.style.fontSize);
  vi.spyOn(box, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(height);
  vi.spyOn(text, 'scrollWidth', 'get').mockImplementation(
    () => letters * LETTER_WIDTH * readSize(),
  );
  vi.spyOn(text, 'offsetHeight', 'get').mockImplementation(readSize);
  return text;
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', undefined);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('fitText', () => {
  it('writes as large as the width allows', () => {
    const text = write(4, { width: 100, height: 80 });
    fitText(text, Number.POSITIVE_INFINITY);
    expect(text.style.fontSize).toBe('50px');
  });

  it('writes as large as the height allows, and never over the largest size asked', () => {
    const text = write(1, { width: 1000, height: 80 });
    fitText(text, Number.POSITIVE_INFINITY);
    expect(text.style.fontSize).toBe('80px');
    fitText(text, 28);
    expect(text.style.fontSize).toBe('28px');
    expect(text.hasAttribute('data-cramped')).toBe(false);
  });

  it('stops at 12 px and says that the text is cramped, so its look may break words', () => {
    const text = write(40, { width: 100, height: 80 });
    fitText(text, Number.POSITIVE_INFINITY);
    expect(text.style.fontSize).toBe('12px');
    expect(text.hasAttribute('data-cramped')).toBe(true);
  });

  it('does nothing for a text that has no box', () => {
    expect(fitText(null, 28)).toBeUndefined();
    expect(fitText(document.createElement('p'), 28)).toBeUndefined();
  });
});
