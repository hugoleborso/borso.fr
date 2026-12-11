import { describe, expect, it } from 'vitest';
import { buildAmountDueCents } from './amount-due.core';

const PRICES = { solo: 4_000, relay: 10_000 };

// @FollowsBlueprint test-pure-unit
describe('buildAmountDueCents', () => {
  it('charges a solo runner the bib price', () => {
    expect(buildAmountDueCents('solo', PRICES)).toBe(4_000);
  });

  it('charges a relay team its team price once, whatever its size', () => {
    expect(buildAmountDueCents('relay', PRICES)).toBe(10_000);
  });

  it('owes nothing yet for a kind whose price is unset', () => {
    expect(buildAmountDueCents('relay', { solo: 4_000, relay: null })).toBeNull();
  });
});
