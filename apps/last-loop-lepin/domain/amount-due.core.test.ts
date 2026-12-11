import { describe, expect, it } from 'vitest';
import { buildAmountDueCents } from './amount-due.core';

// @FollowsBlueprint test-pure-unit
describe('buildAmountDueCents', () => {
  it('charges a solo runner the bib price', () => {
    expect(buildAmountDueCents('solo', 4_000)).toBe(4_000);
  });

  it('charges a relay team the bib price once, whatever its size', () => {
    expect(buildAmountDueCents('relay', 4_000)).toBe(4_000);
  });
});
