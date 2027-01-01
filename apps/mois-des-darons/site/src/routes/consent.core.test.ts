import { describe, expect, it } from 'vitest';
import { ApiError } from '@borso/shared/http/api-failure';
import { describeConsent } from './consent.core';

const EXPIRED = new ApiError(400, 'authorization-request-invalid');
const OFFLINE = new TypeError('Failed to fetch');
const OPENED = {
  isDescribed: false,
  readFailure: null,
  answerFailure: null,
  isAnswering: false,
  hasAnswered: false,
};

function readStep(progress: Partial<Parameters<typeof describeConsent>[0]>) {
  return describeConsent({ ...OPENED, ...progress }).step;
}

// @FollowsBlueprint test-pure-unit
describe('describeConsent', () => {
  it('waits, then asks once the assistant is known', () => {
    expect(readStep({})).toBe('loading');
    expect(readStep({ isDescribed: true })).toBe('question');
  });

  it('sends the member back to the assistant when the request is no longer good', () => {
    expect(readStep({ readFailure: EXPIRED })).toBe('invalid');
    expect(readStep({ isDescribed: true, answerFailure: EXPIRED })).toBe('invalid');
  });

  it('keeps the request when only the network failed', () => {
    expect(readStep({ readFailure: OFFLINE })).toBe('unreachable');
    expect(readStep({ isDescribed: true, answerFailure: OFFLINE })).toBe('question');
  });

  it('takes one answer', () => {
    expect(describeConsent(OPENED).isAnswered).toBe(false);
    expect(describeConsent({ ...OPENED, isAnswering: true }).isAnswered).toBe(true);
    expect(describeConsent({ ...OPENED, hasAnswered: true }).isAnswered).toBe(true);
  });
});
