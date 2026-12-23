import { describe, expect, it } from 'vitest';
import { selectCardHeight } from './success-row.core';

const PLAIN = { proof: 'none', isRefused: false } as const;
const IN_THE_GRID = { isLead: false, canDeclareAgain: false };

// @FollowsBlueprint test-pure-unit
describe('selectCardHeight', () => {
  it('gives one row to a success, more to a lock, and more again to a photo', () => {
    expect(selectCardHeight(PLAIN, IN_THE_GRID)).toBe(1);
    expect(selectCardHeight({ ...PLAIN, proof: 'admins-only' }, IN_THE_GRID)).toBe(2);
    expect(selectCardHeight({ ...PLAIN, proof: 'visible' }, IN_THE_GRID)).toBe(4);
  });

  it('gives the lead its own height', () => {
    const lead = { ...PLAIN, proof: 'visible' } as const;
    expect(selectCardHeight(lead, { ...IN_THE_GRID, isLead: true })).toBe(5);
  });

  it('makes room for the reason of a refusal, line after line', () => {
    const refused = { ...PLAIN, isRefused: true };
    expect(selectCardHeight(refused, IN_THE_GRID)).toBe(2);
    expect(selectCardHeight({ ...refused, refusalReason: 'a'.repeat(80) }, IN_THE_GRID)).toBe(2);
    expect(selectCardHeight({ ...refused, refusalReason: 'a'.repeat(81) }, IN_THE_GRID)).toBe(3);
  });

  it('makes room for the button of its author', () => {
    const refused = { ...PLAIN, isRefused: true, refusalReason: 'Photo floue' };
    expect(selectCardHeight(refused, { ...IN_THE_GRID, canDeclareAgain: true })).toBe(3);
  });

  it('never grows past seven rows, for the longest reason under a photo', () => {
    const longest = { proof: 'visible', isRefused: true, refusalReason: 'a'.repeat(280) } as const;
    expect(selectCardHeight(longest, { isLead: false, canDeclareAgain: true })).toBe(7);
  });
});
