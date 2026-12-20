import type { GameErrorCode } from '@domain/game-error.core';

const REFUSAL_BY_ACCOUNT_HANDLING_CODE: ReadonlyMap<string, GameErrorCode> = new Map([
  ['CHALLENGE_NOT_FOUND', 'passkey-not-verified'],
  ['FAILED_TO_VERIFY_REGISTRATION', 'passkey-not-verified'],
  ['PASSKEY_NOT_FOUND', 'passkey-not-verified'],
  ['AUTHENTICATION_FAILED', 'passkey-not-verified'],
  ['RESOLVED_USER_INVALID', 'passkey-not-verified'],
  ['YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY', 'passkey-not-verified'],
  ['SESSION_REQUIRED', 'passkey-not-verified'],
  ['VALIDATION_ERROR', 'passkey-not-verified'],
]);

export type SignInRefusalFields = Readonly<{
  'account.sign_in_failed': 'passkey';
  'account.credential_copied': boolean;
}>;

// @FollowsBlueprint core-lookup-table
export function selectPasskeyRefusal(accountHandlingCode: string | null): GameErrorCode | null {
  return REFUSAL_BY_ACCOUNT_HANDLING_CODE.get(String(accountHandlingCode)) ?? null;
}

export function describeSignInRefusal(isCopiedCredential: boolean): SignInRefusalFields {
  return {
    'account.sign_in_failed': 'passkey',
    'account.credential_copied': isCopiedCredential,
  };
}
