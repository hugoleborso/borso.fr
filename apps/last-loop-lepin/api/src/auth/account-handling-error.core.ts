import type { AuthDenialReason } from './auth.core';

const DENIAL_REASON_BY_ACCOUNT_HANDLING_CODE: ReadonlyMap<string, AuthDenialReason> = new Map<
  string,
  AuthDenialReason
>([
  ['INVALID_EMAIL_OR_PASSWORD', 'invalid-credentials'],
  ['INVALID_EMAIL', 'invalid-credentials'],
  ['PASSWORD_TOO_LONG', 'invalid-credentials'],
  ['INVALID_TOKEN', 'invalid-token'],
  ['FAILED_TO_GET_USER_INFO', 'invalid-token'],
  ['USER_EMAIL_NOT_FOUND', 'invalid-token'],
  ['OAUTH_LINK_ERROR', 'invalid-token'],
  ['EMAIL_NOT_VERIFIED', 'email-unverified'],
  ['PROVIDER_NOT_FOUND', 'misconfigured'],
  ['ID_TOKEN_NOT_SUPPORTED', 'misconfigured'],
  ['EMAIL_PASSWORD_DISABLED', 'misconfigured'],
]);

// @FollowsBlueprint core-lookup-table
export function denialReasonForAccountHandlingCode(code: string): AuthDenialReason | null {
  return DENIAL_REASON_BY_ACCOUNT_HANDLING_CODE.get(code) ?? null;
}
