import { describe, expect, it } from 'vitest';
import { selectWholeLinesHeight } from './whole-lines.core';

const LINES = [
  { top: 4, bottom: 24 },
  { top: 32, bottom: 52 },
  { top: 60, bottom: 80 },
];

// @FollowsBlueprint test-pure-unit
describe('selectWholeLinesHeight', () => {
  it('stops above the first line the frame would cut, and above those after it', () => {
    expect(selectWholeLinesHeight(LINES, 40)).toBe(32);
    expect(selectWholeLinesHeight([...LINES].reverse(), 40)).toBe(32);
  });

  it('keeps a line that ends exactly at the bottom of the frame', () => {
    expect(selectWholeLinesHeight(LINES, 52)).toBe(52);
  });

  it('keeps the whole frame when no line is cut, or when it holds no text', () => {
    expect(selectWholeLinesHeight(LINES, 90)).toBe(90);
    expect(selectWholeLinesHeight([], 90)).toBe(90);
  });

  it('stops at the frame when the next line starts below it', () => {
    expect(selectWholeLinesHeight(LINES, 55)).toBe(55);
  });

  it('never goes below zero', () => {
    expect(selectWholeLinesHeight([{ top: -3, bottom: 17 }], 10)).toBe(0);
  });
});
