import { z } from 'zod';
import type { TalosErrorCode } from '../helpers/errors/talos-error.types';

const PASSKEY_VERIFICATION_FAILED: TalosErrorCode = 'passkey-verification-failed';
const INVALID_AUTHORIZATION_REQUEST: TalosErrorCode = 'invalid-authorization-request';

const TALOS_ERROR_BY_ACCOUNT_HANDLING_CODE: ReadonlyMap<string | null, TalosErrorCode> = new Map([
  ['CHALLENGE_NOT_FOUND', PASSKEY_VERIFICATION_FAILED],
  ['PASSKEY_NOT_FOUND', PASSKEY_VERIFICATION_FAILED],
  ['AUTHENTICATION_FAILED', PASSKEY_VERIFICATION_FAILED],
  ['FAILED_TO_VERIFY_REGISTRATION', PASSKEY_VERIFICATION_FAILED],
  ['YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY', PASSKEY_VERIFICATION_FAILED],
  ['SESSION_REQUIRED', PASSKEY_VERIFICATION_FAILED],
  ['VALIDATION_ERROR', PASSKEY_VERIFICATION_FAILED],
]);

const TALOS_ERROR_BY_OAUTH_ERROR: ReadonlyMap<string, TalosErrorCode> = new Map([
  ['invalid_signature', INVALID_AUTHORIZATION_REQUEST],
  ['invalid_request', INVALID_AUTHORIZATION_REQUEST],
  ['invalid_client', INVALID_AUTHORIZATION_REQUEST],
]);

const oauthRefusalSchema = z.object({ body: z.object({ error: z.string() }) });

// @FollowsBlueprint core-lookup-table
export function selectTalosErrorForAccountHandlingCode(code: string | null): TalosErrorCode | null {
  return TALOS_ERROR_BY_ACCOUNT_HANDLING_CODE.get(code) ?? null;
}

export function selectTalosErrorForOAuthRefusal(refusal: unknown): TalosErrorCode | null {
  const oauthRefusal = oauthRefusalSchema.safeParse(refusal);
  return oauthRefusal.success
    ? (TALOS_ERROR_BY_OAUTH_ERROR.get(oauthRefusal.data.body.error) ?? null)
    : null;
}
