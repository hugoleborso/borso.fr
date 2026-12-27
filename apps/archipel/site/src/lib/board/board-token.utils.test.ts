import type { NumberToken } from '@domain/board/board.types';
import { describe, expect, it } from 'vitest';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH, unprojectGround } from './board-tilt.utils';
import { isHotToken, listPipCentres, readTokenInk } from './board-token.utils';

const NUMBER_TOKENS: readonly NumberToken[] = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const PRECISION = 9;
const { arc, radius: pipRadius } = MARK.token.pips;

// @FollowsBlueprint test-pure-unit
describe('number tokens', () => {
  it('marks only the six and the eight as hot, and writes them in red', () => {
    const tokens: NumberToken[] = [2, 5, 6, 8, 9, 12];
    expect(tokens.filter((token) => isHotToken(token))).toEqual([6, 8]);
    expect(readTokenInk(8)).toBe('var(--color-token-red)');
    expect(readTokenInk(5)).toBe('var(--color-token-ink)');
  });

  it('draws one pip per way to roll the number', () => {
    const counts = [2, 3, 6, 8, 10, 12] as const;
    expect(counts.map((token) => listPipCentres(1, token).length)).toEqual([1, 2, 5, 5, 3, 1]);
  });

  it('sets the pips on an arc along the lower edge, evenly on both sides of the middle', () => {
    const [first, second, middle, , last] = listPipCentres(2, 8);
    expect(middle?.x).toBeCloseTo(0, PRECISION);
    expect(middle?.y).toBeCloseTo(2 * arc * SEEN_DEPTH, PRECISION);
    expect(first?.x).toBeCloseTo(-2 * arc * 0.5, PRECISION);
    expect(last?.x).toBeCloseTo(2 * arc * 0.5, PRECISION);
    expect(second?.y).toBeGreaterThan(first?.y ?? Infinity);
    expect(second?.y).toBeLessThan(middle?.y ?? 0);
  });

  it.each(NUMBER_TOKENS)('keeps every pip of the %i on its token and below its digits', (token) => {
    const baseline = MARK.token.font * MARK.token.baselineInFonts;
    for (const pip of listPipCentres(1, token)) {
      const ground = unprojectGround(pip);
      expect(Math.hypot(ground.x, ground.y) + pipRadius / SEEN_DEPTH).toBeLessThan(1);
      expect(pip.y - pipRadius).toBeGreaterThan(baseline);
    }
  });
});
