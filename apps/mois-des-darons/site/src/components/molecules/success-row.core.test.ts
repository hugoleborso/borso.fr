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

  it('makes one more row for a refusal, whose reason never takes more than two lines', () => {
    expect(selectCardHeight({ ...PLAIN, isRefused: true }, IN_THE_GRID)).toBe(2);
  });

  it('makes room for the button of its author', () => {
    const refused = { ...PLAIN, isRefused: true };
    expect(selectCardHeight(refused, { ...IN_THE_GRID, canDeclareAgain: true })).toBe(3);
  });

  it('never grows past six rows, for a refused photo to declare again', () => {
    const longest = { proof: 'visible', isRefused: true } as const;
    expect(selectCardHeight(longest, { isLead: false, canDeclareAgain: true })).toBe(6);
  });
});
