import { describe, expect, it } from 'vitest';
import { readRefusalReason, selectRefusalStep } from './refuse-success-form.core';

const LONGEST = 280;

// @FollowsBlueprint test-pure-unit
describe('readRefusalReason', () => {
  it('takes a reason without the spaces around it', () => {
    expect(readRefusalReason('  On ne voit rien ')).toBe('On ne voit rien');
    expect(readRefusalReason('a'.repeat(LONGEST))).toHaveLength(LONGEST);
  });

  it('refuses an empty reason and one too long', () => {
    expect(readRefusalReason('')).toBeNull();
    expect(readRefusalReason('   ')).toBeNull();
    expect(readRefusalReason('a'.repeat(LONGEST + 1))).toBeNull();
  });
});

describe('selectRefusalStep', () => {
  it('offers the refusal, then asks for its reason, to a reader who may refuse', () => {
    expect(selectRefusalStep(true, false)).toBe('offered');
    expect(selectRefusalStep(true, true)).toBe('asked');
    expect(selectRefusalStep(false, true)).toBe('none');
  });
});
