import { describe, expect, it } from 'vitest';
import { readAccountHandlingErrorCode } from './account-handling-error.utils';

class RefusalLikeApiError extends Error {
  readonly body: { readonly code: string; readonly message: string };

  constructor(code: string) {
    super(code);
    this.body = { code, message: 'refused' };
  }
}

// @FollowsBlueprint test-pure-unit
describe('readAccountHandlingErrorCode', () => {
  it('reads the code Better Auth puts in the body of its error', () => {
    expect(
      readAccountHandlingErrorCode(new RefusalLikeApiError('INVALID_USERNAME_OR_PASSWORD')),
    ).toBe('INVALID_USERNAME_OR_PASSWORD');
    expect(readAccountHandlingErrorCode({ body: { code: 'AUTHENTICATION_FAILED' } })).toBe(
      'AUTHENTICATION_FAILED',
    );
  });

  it('answers null for an error that carries no Better Auth code', () => {
    expect(readAccountHandlingErrorCode(new Error('socket hang up'))).toBeNull();
    expect(readAccountHandlingErrorCode({ body: {} })).toBeNull();
    expect(readAccountHandlingErrorCode({ body: { code: 42 } })).toBeNull();
    expect(readAccountHandlingErrorCode(null)).toBeNull();
  });
});
