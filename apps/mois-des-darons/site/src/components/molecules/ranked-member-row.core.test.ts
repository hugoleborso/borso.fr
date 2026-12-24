import { describe, expect, it } from 'vitest';
import { selectGaugePercent } from './ranked-member-row.core';

// @FollowsBlueprint test-pure-unit
describe('selectGaugePercent', () => {
  it('fills the gauge by the share of the goal reached', () => {
    expect(selectGaugePercent(131, 250)).toBe(52);
  });

  it('stops at a full gauge once the goal is passed', () => {
    expect(selectGaugePercent(400, 250)).toBe(100);
  });
});
