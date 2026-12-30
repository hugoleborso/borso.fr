import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { selectPasswordFact, selectPasswordResetErrorKey } from './password-reset.core';

// @FollowsBlueprint test-pure-unit
describe('selectPasswordResetErrorKey', () => {
  it('says the email has no password account when the API finds none', () => {
    expect(selectPasswordResetErrorKey(new ApiError(404, null))).toBe(
      'admin.password-reset.not-found',
    );
  });

  it('falls back to a generic failure for any other answer or a network error', () => {
    expect(selectPasswordResetErrorKey(new ApiError(403, null))).toBe(
      'admin.password-reset.failed',
    );
    expect(selectPasswordResetErrorKey(new Error('offline'))).toBe('admin.password-reset.failed');
  });
});

describe('selectPasswordFact', () => {
  it('is one fact for one account, however its address is typed', () => {
    expect(selectPasswordFact(' Alice@Example.test ')).toBe('password:alice@example.test');
  });
});
