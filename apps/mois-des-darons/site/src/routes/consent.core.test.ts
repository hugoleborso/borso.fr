import { describe, expect, it } from 'vitest';
import { ApiError } from '@borso/shared/http/api-failure';
import { selectConsentView } from './consent.core';

const EXPIRED = new ApiError(400, 'authorization-request-invalid');
const OFFLINE = new TypeError('Failed to fetch');
const OPENED = { isDescribed: false, readFailure: null, answerFailure: null };

// @FollowsBlueprint test-pure-unit
describe('selectConsentView', () => {
  it('waits, then asks once the assistant is known', () => {
    expect(selectConsentView(OPENED)).toBe('loading');
    expect(selectConsentView({ ...OPENED, isDescribed: true })).toBe('question');
  });

  it('sends the member back to the assistant when the request is no longer good', () => {
    expect(selectConsentView({ ...OPENED, readFailure: EXPIRED })).toBe('invalid');
    expect(selectConsentView({ ...OPENED, isDescribed: true, answerFailure: EXPIRED })).toBe(
      'invalid',
    );
  });

  it('keeps the request when only the network failed', () => {
    expect(selectConsentView({ ...OPENED, readFailure: OFFLINE })).toBe('unreachable');
    expect(selectConsentView({ ...OPENED, isDescribed: true, answerFailure: OFFLINE })).toBe(
      'question',
    );
  });
});
