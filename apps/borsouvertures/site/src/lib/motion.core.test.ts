import { describe, expect, it } from 'vitest';
import {
  isCountUpDrawn,
  isMotionOver,
  parseDuration,
  selectCountedValue,
  selectFlight,
} from './motion.core';

// @FollowsBlueprint test-pure-unit
describe('parseDuration', () => {
  it('reads the two units a stylesheet can hold, with the spaces around them', () => {
    expect(parseDuration('280ms')).toBe(280);
    expect(parseDuration(' .28s ')).toBe(280);
    expect(parseDuration('1.5s')).toBe(1500);
  });

  it('is no time at all for anything else', () => {
    expect(parseDuration('')).toBe(0);
    expect(parseDuration('280')).toBe(0);
    expect(parseDuration('x280ms')).toBe(0);
    expect(parseDuration('280msx')).toBe(0);
  });
});

describe('selectFlight', () => {
  it('goes from the centre of a box to the centre of another', () => {
    const from = { left: 100, top: 300, width: 80, height: 40 };
    const target = { left: 300, top: 10, width: 20, height: 30 };
    expect(selectFlight(from, target)).toEqual({ shiftX: 170, shiftY: -295 });
  });
});

describe('selectCountedValue', () => {
  it('starts at one end, stops at the other and slows down on the way', () => {
    expect(selectCountedValue(20, 30, 0)).toBe(20);
    expect(selectCountedValue(0, 100, 0.5)).toBe(88);
    expect(selectCountedValue(20, 30, 1)).toBe(30);
  });

  it('never leaves the two ends', () => {
    expect(selectCountedValue(20, 30, -1)).toBe(20);
    expect(selectCountedValue(20, 30, 2)).toBe(30);
  });
});

describe('isMotionOver', () => {
  it('waits for the whole of the time', () => {
    expect(isMotionOver(0.99)).toBe(false);
    expect(isMotionOver(1)).toBe(true);
  });
});

describe('isCountUpDrawn', () => {
  it('counts when the number changed and the reader accepts motion', () => {
    expect(isCountUpDrawn({ from: 20, to: 30, isAnimatable: true })).toBe(true);
    expect(isCountUpDrawn({ from: 20, to: 20, isAnimatable: true })).toBe(false);
    expect(isCountUpDrawn({ from: 20, to: 30, isAnimatable: false })).toBe(false);
  });
});
