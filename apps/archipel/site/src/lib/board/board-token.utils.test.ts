import type { NumberToken } from '@domain/board/board.types';
import { describe, expect, it } from 'vitest';
import { isHotToken, listPipCentres, readTokenLook } from './board-token.utils';

const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('number tokens', () => {
  it('marks only the six and the eight as hot', () => {
    const tokens: NumberToken[] = [2, 5, 6, 8, 9, 12];
    expect(tokens.map((token) => isHotToken(token))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
  });

  it('draws one pip per way to roll the number, centred under it', () => {
    expect(listPipCentres({ x: 0, y: 0 }, 1, 2)).toHaveLength(1);
    const eight = listPipCentres({ x: 0, y: 0 }, 1, 8);
    expect(eight).toHaveLength(5);
    expect(eight[2]?.x).toBeCloseTo(0, PRECISION);
    const six = listPipCentres({ x: 1, y: 1 }, 2, 6);
    expect(six[0]?.x).toBeCloseTo(1 - 2 * 2 * 0.22, PRECISION);
    expect(six[4]?.x).toBeCloseTo(1 + 2 * 2 * 0.22, PRECISION);
    expect(six.every((pip) => Math.abs(pip.y - (1 + 2 * 0.6)) < 1e-9)).toBe(true);
  });
});

describe('readTokenLook', () => {
  it('raises the six and the eight in red and keeps the others quiet', () => {
    expect(readTokenLook(8)).toMatchObject({
      ink: 'var(--color-token-red)',
      side: 'var(--color-sand-deep)',
    });
    expect(readTokenLook(5)).toMatchObject({ ink: 'var(--color-token-ink)', side: null });
  });

  it('shrinks the numeral of a two digit number', () => {
    expect(readTokenLook(10).font).toBeLessThan(readTokenLook(9).font);
    expect(readTokenLook(12).font).toBeLessThan(readTokenLook(8).font);
    expect(readTokenLook(8).font).toBeGreaterThan(readTokenLook(9).font);
  });
});
