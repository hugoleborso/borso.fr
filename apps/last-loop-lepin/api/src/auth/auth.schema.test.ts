import { describe, expect, it } from 'vitest';
import {
  googleSignInInputSchema,
  newPasswordInputSchema,
  passwordResetRequestInputSchema,
} from './auth.schema';

const MAXIMUM_ID_TOKEN_LENGTH = 4_096;

describe('googleSignInInputSchema', () => {
  it('accepts the credential Google hands the button', () => {
    expect(
      googleSignInInputSchema.safeParse({ credential: 'header.claims.signature' }).success,
    ).toBe(true);
  });

  it('refuses an empty credential and one longer than any Google ID token', () => {
    expect(googleSignInInputSchema.safeParse({ credential: '' }).success).toBe(false);
    expect(
      googleSignInInputSchema.safeParse({ credential: 'x'.repeat(MAXIMUM_ID_TOKEN_LENGTH + 1) })
        .success,
    ).toBe(false);
  });

  it('refuses a body with no credential', () => {
    expect(googleSignInInputSchema.safeParse({}).success).toBe(false);
  });
});

function isAccepted(token: string, password: string): boolean {
  return newPasswordInputSchema.safeParse({ token, password }).success;
}

describe('newPasswordInputSchema', () => {
  it('holds the new password to the length limits of a sign-up', () => {
    expect([7, 8, 128, 129].map((length) => isAccepted('token', 'x'.repeat(length)))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it('takes a token of any length, which the service then refuses as a link that no longer works', () => {
    expect(isAccepted('x'.repeat(200), 'long enough')).toBe(true);
    expect(newPasswordInputSchema.safeParse({ password: 'long enough' }).success).toBe(false);
  });
});

describe('passwordResetRequestInputSchema', () => {
  it('takes an address in any case and refuses anything else', () => {
    expect(passwordResetRequestInputSchema.safeParse({ email: 'Lou@Example.FR' }).success).toBe(
      true,
    );
    expect(passwordResetRequestInputSchema.safeParse({ email: 'lou' }).success).toBe(false);
  });
});
