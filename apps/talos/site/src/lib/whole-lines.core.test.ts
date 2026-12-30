import { describe, expect, it } from 'vitest';
import {
  isBelowTheCut,
  isTextClipped,
  isWiderThanItsFrame,
  selectWholeLinesHeight,
} from './whole-lines.core';

const LINES = [
  { top: 4, bottom: 24 },
  { top: 32, bottom: 52 },
  { top: 60, bottom: 80 },
];

// @FollowsBlueprint test-pure-unit
describe('selectWholeLinesHeight', () => {
  it('stops under the last line the frame shows whole, so no empty band follows it', () => {
    expect(selectWholeLinesHeight(LINES, [], 40)).toBe(24);
    expect(selectWholeLinesHeight([...LINES].reverse(), [], 40)).toBe(24);
    expect(selectWholeLinesHeight(LINES, [], 55)).toBe(52);
  });

  it('drops a whole line that sits beside or under a cut one', () => {
    const cells = [
      { top: 4, bottom: 24 },
      { top: 32, bottom: 60 },
      { top: 30, bottom: 38 },
    ];
    expect(selectWholeLinesHeight(cells, [], 40)).toBe(24);
  });

  it('shows a box that fits down to its own bottom, under its last line', () => {
    expect(selectWholeLinesHeight(LINES, [64], 70)).toBe(52);
    expect(selectWholeLinesHeight(LINES, [58], 70)).toBe(58);
  });

  it('cuts a box that does not fit under its last whole line, and not above the box', () => {
    expect(selectWholeLinesHeight(LINES, [92], 70)).toBe(52);
  });

  it('stops above a first line the frame would cut', () => {
    expect(selectWholeLinesHeight(LINES, [], 20)).toBe(4);
  });

  it('keeps a line that ends exactly at the bottom of the frame', () => {
    expect(selectWholeLinesHeight(LINES, [], 52)).toBe(52);
  });

  it('keeps the whole frame when it holds no text', () => {
    expect(selectWholeLinesHeight([], [], 90)).toBe(90);
  });

  it('never goes below zero', () => {
    expect(selectWholeLinesHeight([{ top: -3, bottom: 17 }], [], 10)).toBe(0);
  });
});

describe('isTextClipped', () => {
  it('counts the place of the hint as room, and forgives one pixel of rounding', () => {
    const room = { frameHeight: 100, hintHeight: 20 };
    expect(isTextClipped({ ...room, contentHeight: 121 })).toBe(false);
    expect(isTextClipped({ ...room, contentHeight: 122 })).toBe(true);
  });
});

describe('isWiderThanItsFrame', () => {
  it('holds from the first pixel out', () => {
    expect(isWiderThanItsFrame({ scrollWidth: 300, clientWidth: 300 })).toBe(false);
    expect(isWiderThanItsFrame({ scrollWidth: 301, clientWidth: 300 })).toBe(true);
  });
});

describe('isBelowTheCut', () => {
  it('keeps a link whose first line shows whole, and one that is not drawn', () => {
    expect(isBelowTheCut({ top: 4, bottom: 24 }, 24)).toBe(false);
    expect(isBelowTheCut({ top: 4, bottom: 24 }, 23)).toBe(true);
    expect(isBelowTheCut(undefined, 24)).toBe(false);
  });
});
