import { z } from 'zod';

export type AccountHandlingRefusal =
  | 'invalid-credentials'
  | 'invalid-password'
  | 'unknown-member'
  | 'passkey-verification-failed';

const REFUSAL_BY_BETTER_AUTH_CODE = {
  INVALID_USERNAME_OR_PASSWORD: 'invalid-credentials',
  USERNAME_TOO_SHORT: 'invalid-credentials',
  USERNAME_TOO_LONG: 'invalid-credentials',
  INVALID_USERNAME: 'invalid-credentials',
  PASSWORD_TOO_LONG: 'invalid-credentials',
  INVALID_PASSWORD: 'invalid-password',
  PASSWORD_TOO_SHORT: 'invalid-password',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'unknown-member',
  CHALLENGE_NOT_FOUND: 'passkey-verification-failed',
  PASSKEY_NOT_FOUND: 'passkey-verification-failed',
  AUTHENTICATION_FAILED: 'passkey-verification-failed',
  FAILED_TO_VERIFY_REGISTRATION: 'passkey-verification-failed',
  YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY: 'passkey-verification-failed',
  SESSION_REQUIRED: 'passkey-verification-failed',
  VALIDATION_ERROR: 'passkey-verification-failed',
} as const satisfies Record<string, AccountHandlingRefusal>;

type KnownBetterAuthCode = keyof typeof REFUSAL_BY_BETTER_AUTH_CODE;

function isKnownBetterAuthCode(code: string): code is KnownBetterAuthCode {
  return Object.hasOwn(REFUSAL_BY_BETTER_AUTH_CODE, code);
}

// @FollowsBlueprint core-lookup-table
export function selectAccountHandlingRefusal(code: string): AccountHandlingRefusal | null {
  if (!isKnownBetterAuthCode(code)) return null;
  return REFUSAL_BY_BETTER_AUTH_CODE[code];
}

const oauthRefusalSchema = z.object({ body: z.object({ error: z.string() }) });

export function readOAuthRefusalCode(error: unknown): string | null {
  const refusal = oauthRefusalSchema.safeParse(error);
  return refusal.success ? refusal.data.body.error : null;
}
