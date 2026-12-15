import { describe, expect, it } from 'vitest';
import {
  buildPaymentReference,
  isPaymentReference,
  PAYMENT_REFERENCE_ALPHABET,
} from './payment-reference.core';

// @FollowsBlueprint test-pure-unit
describe('payment reference', () => {
  it('leaves out the characters a reader confuses', () => {
    expect(PAYMENT_REFERENCE_ALPHABET).not.toMatch(/[0O1I]/);
    expect(PAYMENT_REFERENCE_ALPHABET).toHaveLength(32);
  });

  it('builds 3L- and four characters from the first four random values', () => {
    expect(buildPaymentReference([0, 1, 31, 32, 5])).toBe('3L-AB9A');
  });

  it('wraps a random value past the alphabet back into it', () => {
    expect(buildPaymentReference([255, 254, 253, 252])).toBe('3L-9876');
  });

  it('recognises a reference it built and refuses anything else', () => {
    expect(isPaymentReference(buildPaymentReference([7, 8, 9, 10]))).toBe(true);
    expect(isPaymentReference('3L-AB0A')).toBe(false);
    expect(isPaymentReference('3L-ABCDE')).toBe(false);
    expect(isPaymentReference('x3L-ABCD')).toBe(false);
    expect(isPaymentReference('3l-abcd')).toBe(false);
  });
});
