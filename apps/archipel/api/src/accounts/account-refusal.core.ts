import type { GameErrorCode } from '../helpers/errors/game-error.types';

const REFUSAL_BY_ACCOUNT_HANDLING_CODE: ReadonlyMap<string, GameErrorCode> = new Map<
  string,
  GameErrorCode
>([
  ['INVALID_EMAIL_OR_PASSWORD', 'sign-in-refused'],
  ['INVALID_EMAIL', 'sign-in-refused'],
  ['PASSWORD_TOO_LONG', 'sign-in-refused'],
  ['PASSWORD_TOO_SHORT', 'sign-in-refused'],
  ['CREDENTIAL_ACCOUNT_NOT_FOUND', 'sign-in-refused'],
  ['USER_ALREADY_EXISTS', 'email-taken'],
  ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'email-taken'],
  ['INVALID_TOKEN', 'link-expired'],
  ['FAILED_TO_GET_USER_INFO', 'sign-in-refused'],
  ['USER_EMAIL_NOT_FOUND', 'sign-in-refused'],
  ['PROVIDER_NOT_FOUND', 'google-unavailable'],
  ['ID_TOKEN_NOT_SUPPORTED', 'google-unavailable'],
  ['CHALLENGE_NOT_FOUND', 'passkey-refused'],
  ['FAILED_TO_VERIFY_REGISTRATION', 'passkey-refused'],
  ['PASSKEY_NOT_FOUND', 'passkey-refused'],
  ['AUTHENTICATION_FAILED', 'passkey-refused'],
  ['YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY', 'passkey-refused'],
  ['SESSION_REQUIRED', 'session-required'],
  ['VALIDATION_ERROR', 'passkey-refused'],
]);

const ACCOUNT_NOT_WRITTEN_CODE = 'FAILED_TO_CREATE_USER';

// @FollowsBlueprint core-lookup-table
export function selectAccountRefusal(accountHandlingCode: string | null): GameErrorCode | null {
  return REFUSAL_BY_ACCOUNT_HANDLING_CODE.get(String(accountHandlingCode)) ?? null;
}

export function isAccountNotWritten(accountHandlingCode: string | null): boolean {
  return accountHandlingCode === ACCOUNT_NOT_WRITTEN_CODE;
}
