import { describe, expect, it } from 'vitest';
import {
  barHeightRatio,
  followSlide,
  isSlideAlongBars,
  levelFromTravel,
} from './energy-meter.utils';

const MINIMUM = 1;
const MAXIMUM = 10;

describe('levelFromTravel', () => {
  it('holds the level while the finger has not crossed half a step', () => {
    expect(levelFromTravel(5, 0, MINIMUM, MAXIMUM)).toBe(5);
    expect(levelFromTravel(5, 15, MINIMUM, MAXIMUM)).toBe(5);
    expect(levelFromTravel(5, -15, MINIMUM, MAXIMUM)).toBe(5);
  });

  it('advances one level per 32 px of travel, in both directions', () => {
    expect(levelFromTravel(5, 32, MINIMUM, MAXIMUM)).toBe(6);
    expect(levelFromTravel(5, 96, MINIMUM, MAXIMUM)).toBe(8);
    expect(levelFromTravel(5, -64, MINIMUM, MAXIMUM)).toBe(3);
  });

  it('clamps at both ends rather than running off the scale', () => {
    expect(levelFromTravel(9, 500, MINIMUM, MAXIMUM)).toBe(MAXIMUM);
    expect(levelFromTravel(2, -500, MINIMUM, MAXIMUM)).toBe(MINIMUM);
  });

  it('answers nothing for a travel that is not a number', () => {
    expect(levelFromTravel(5, Number.NaN, MINIMUM, MAXIMUM)).toBeNull();
    expect(levelFromTravel(5, Number.POSITIVE_INFINITY, MINIMUM, MAXIMUM)).toBeNull();
  });
});

describe('isSlideAlongBars', () => {
  it.each([
    [18, 5, true],
    [-18, 5, true],
    [18, -17, true],
    [18, 18, false],
    [18, 50, false],
    [18, -50, false],
    [-18, -50, false],
  ])('reads a travel of %i across and %i down as a slide: %s', (across, down, isSlide) => {
    expect(isSlideAlongBars(across, down)).toBe(isSlide);
  });
});

describe('barHeightRatio', () => {
  it('keeps the lowest bar visible and the highest full', () => {
    expect(barHeightRatio(MINIMUM, MINIMUM, MAXIMUM)).toBeCloseTo(0.28);
    expect(barHeightRatio(MAXIMUM, MINIMUM, MAXIMUM)).toBeCloseTo(1);
  });

  it('rises monotonically between the ends', () => {
    const ratios = [2, 3, 4, 5].map((level) => barHeightRatio(level, MINIMUM, MAXIMUM));
    expect(ratios).toEqual([...ratios].sort((left, right) => left - right));
  });

  it('answers a full bar for a degenerate scale rather than dividing by zero', () => {
    expect(barHeightRatio(4, 4, 4)).toBe(1);
  });
});

// @FollowsBlueprint test-pure-unit
describe('followSlide', () => {
  const gesture = { pointerId: 1, startX: 100, startY: 100, startLevel: 5, isSliding: false };
  const scale = { value: 5, minimum: MINIMUM, maximum: MAXIMUM };

  it('moves the level once the finger slides along the bars', () => {
    expect(followSlide(gesture, { pointerId: 1, clientX: 132, clientY: 110 }, scale)).toEqual({
      gesture: { ...gesture, isSliding: true },
      level: 6,
    });
  });

  it('leaves the level to a page scroll, until a slide has begun', () => {
    const down = { pointerId: 1, clientX: 132, clientY: 180 };
    expect(followSlide(gesture, down, scale)).toBeNull();
    expect(followSlide({ ...gesture, isSliding: true }, down, scale)?.level).toBe(6);
  });

  it('changes nothing for another finger, no gesture, the same level or no travel', () => {
    const along = { pointerId: 1, clientX: 132, clientY: 100 };
    expect(followSlide(gesture, { ...along, pointerId: 2 }, scale)).toBeNull();
    expect(followSlide(null, along, scale)).toBeNull();
    expect(followSlide(gesture, along, { ...scale, value: 6 })).toBeNull();
    const sliding = { ...gesture, isSliding: true };
    expect(followSlide(sliding, { ...along, clientX: Number.NaN }, scale)).toBeNull();
  });
});
