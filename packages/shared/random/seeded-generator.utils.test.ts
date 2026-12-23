import { describe, expect, it } from 'vitest';
import { mulberry32, seedFromText, shuffleWithDraw } from './seeded-generator.utils';

// @FollowsBlueprint test-pure-unit
describe('mulberry32', () => {
  it('is deterministic for a fixed seed', () => {
    const firstStream = mulberry32(0x1234);
    const secondStream = mulberry32(0x1234);
    const firstSequence = Array.from({ length: 10 }, firstStream);
    const secondSequence = Array.from({ length: 10 }, secondStream);
    expect(firstSequence).toStrictEqual(secondSequence);
  });

  it('produces the same reference sequence it has always produced', () => {
    expect(Array.from({ length: 4 }, mulberry32(0x1234))).toStrictEqual([
      0.5445726229809225, 0.8161922292783856, 0.06448804796673357, 0.9422975336201489,
    ]);
    expect(Array.from({ length: 3 }, mulberry32(1))).toStrictEqual([
      0.6270739405881613, 0.002735721180215478, 0.5274470399599522,
    ]);
  });

  it('produces different streams for different seeds', () => {
    const seedA = mulberry32(1);
    const seedB = mulberry32(2);
    const sequenceA = Array.from({ length: 10 }, seedA);
    const sequenceB = Array.from({ length: 10 }, seedB);
    expect(sequenceA).not.toStrictEqual(sequenceB);
  });

  it('returns values in [0, 1)', () => {
    const stream = mulberry32(99);
    for (let drawIndex = 0; drawIndex < 1000; drawIndex++) {
      const value = stream();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('is approximately uniform across the unit interval', () => {
    const stream = mulberry32(7);
    const buckets = [0, 0, 0, 0];
    const totalDraws = 4000;
    for (let drawIndex = 0; drawIndex < totalDraws; drawIndex++) {
      const value = stream();
      const bucketIndex = Math.min(3, Math.floor(value * 4));
      const bucketCount = buckets[bucketIndex] ?? 0;
      buckets[bucketIndex] = bucketCount + 1;
    }
    for (const bucketCount of buckets) {
      expect(bucketCount).toBeGreaterThan(totalDraws / 4 - totalDraws / 10);
      expect(bucketCount).toBeLessThan(totalDraws / 4 + totalDraws / 10);
    }
  });
});

describe('seedFromText', () => {
  it('hashes text with 32-bit FNV-1a, so a seed typed as words always gives the same number', () => {
    expect(seedFromText('')).toBe(0x811c9dc5);
    expect(seedFromText('a')).toBe(0xe40c292c);
    expect(seedFromText('foobar')).toBe(0xbf9cf968);
  });

  it('gives different seeds for texts that differ by one letter', () => {
    expect(seedFromText('archipel-1')).not.toBe(seedFromText('archipel-2'));
  });
});

describe('shuffleWithDraw', () => {
  const ITEMS = ['a', 'b', 'c', 'd'] as const;

  it('keeps the order when every draw is the lowest', () => {
    expect(shuffleWithDraw(ITEMS, () => 0)).toStrictEqual(['a', 'b', 'c', 'd']);
  });

  it('reverses the order when every draw is the highest', () => {
    expect(shuffleWithDraw(ITEMS, () => 0.999)).toStrictEqual(['d', 'c', 'b', 'a']);
  });

  it('picks the middle item when the draw falls in the middle', () => {
    expect(shuffleWithDraw(ITEMS, () => 0.5)).toStrictEqual(['c', 'b', 'd', 'a']);
  });

  it('returns every item once and leaves the input untouched', () => {
    const digits = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffleWithDraw(digits, mulberry32(42));
    expect(shuffled.toSorted((left, right) => left - right)).toStrictEqual(digits);
    expect(shuffled).not.toStrictEqual(digits);
    expect(digits).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
