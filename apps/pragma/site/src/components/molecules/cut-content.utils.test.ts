import { describe, expect, it } from 'vitest';
import { isCutBelow, isCutSideways } from './cut-content.utils';

const WHOLE = { clientWidth: 300, scrollWidth: 300, clientHeight: 40, scrollHeight: 40 };

// @FollowsBlueprint test-pure-unit
describe('isCutSideways', () => {
  it('reads a row wider than its box as cut, past one pixel of rounding', () => {
    expect(isCutSideways(WHOLE)).toBe(false);
    expect(isCutSideways({ ...WHOLE, scrollWidth: 301 })).toBe(false);
    expect(isCutSideways({ ...WHOLE, scrollWidth: 302 })).toBe(true);
  });

  it('ignores the height', () => {
    expect(isCutSideways({ ...WHOLE, scrollHeight: 400 })).toBe(false);
  });
});

describe('isCutBelow', () => {
  it('reads a text taller than its box as cut, past one pixel of rounding', () => {
    expect(isCutBelow(WHOLE)).toBe(false);
    expect(isCutBelow({ ...WHOLE, scrollHeight: 41 })).toBe(false);
    expect(isCutBelow({ ...WHOLE, scrollHeight: 42 })).toBe(true);
  });

  it('ignores the width', () => {
    expect(isCutBelow({ ...WHOLE, scrollWidth: 900 })).toBe(false);
  });
});
