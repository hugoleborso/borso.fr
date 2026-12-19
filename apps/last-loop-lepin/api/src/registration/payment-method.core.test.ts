import { describe, expect, it } from 'vitest';
import { buildPaymentInstructions, DEFAULT_PAYMENT_METHOD } from './payment-method.core';

const DUE = {
  amountCents: 4_000,
  reference: '3L-K7QM',
  deadline: new Date('2027-01-20T11:00:00Z'),
};

// @FollowsBlueprint test-pure-unit
describe('buildPaymentInstructions', () => {
  it('pays by transfer unless another method is chosen', () => {
    expect(DEFAULT_PAYMENT_METHOD).toBe('transfer');
  });

  it('gives a transfer the amount, the IBAN, the reference, the Wero number and the deadline', () => {
    expect(
      buildPaymentInstructions('transfer', { payeeIban: 'FR76 3000', weroHandle: '+33 6' }, DUE),
    ).toEqual({
      method: 'transfer',
      amountCents: 4_000,
      iban: 'FR76 3000',
      reference: '3L-K7QM',
      weroHandle: '+33 6',
      deadline: '2027-01-20T11:00:00.000Z',
    });
  });

  it('gives no instruction while the organisers have not set an IBAN', () => {
    expect(
      buildPaymentInstructions('transfer', { payeeIban: null, weroHandle: '+33 6' }, DUE),
    ).toBeNull();
  });
});
