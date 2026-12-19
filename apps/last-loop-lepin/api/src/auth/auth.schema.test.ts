import { describe, expect, it } from 'vitest';
import { googleSignInInputSchema } from './auth.schema';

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
