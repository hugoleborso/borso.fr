import { describe, expect, it } from 'vitest';
import { selectWholeLinesHeight } from './whole-lines.core';

const LINES = [
  { top: 4, bottom: 24 },
  { top: 32, bottom: 52 },
  { top: 60, bottom: 80 },
];

// @FollowsBlueprint test-pure-unit
describe('selectWholeLinesHeight', () => {
  it('stops under the last line the frame shows whole, so no empty band follows it', () => {
    expect(selectWholeLinesHeight(LINES, 40)).toBe(24);
    expect(selectWholeLinesHeight([...LINES].reverse(), 40)).toBe(24);
    expect(selectWholeLinesHeight(LINES, 55)).toBe(52);
  });

  it('drops a whole line that sits beside or under a cut one', () => {
    const cells = [
      { top: 4, bottom: 24 },
      { top: 32, bottom: 60 },
      { top: 32, bottom: 38 },
    ];
    expect(selectWholeLinesHeight(cells, 40)).toBe(24);
  });

  it('stops above a first line the frame would cut', () => {
    expect(selectWholeLinesHeight(LINES, 20)).toBe(4);
  });

  it('keeps a line that ends exactly at the bottom of the frame', () => {
    expect(selectWholeLinesHeight(LINES, 52)).toBe(52);
  });

  it('keeps the whole frame when it holds no text', () => {
    expect(selectWholeLinesHeight([], 90)).toBe(90);
  });

  it('never goes below zero', () => {
    expect(selectWholeLinesHeight([{ top: -3, bottom: 17 }], 10)).toBe(0);
  });
});
