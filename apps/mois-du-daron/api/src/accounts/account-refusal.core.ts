import type { CompetitionRefusalCode } from '../helpers/errors/competition-refusal.types';

const REFUSAL_BY_ACCOUNT_HANDLING_CODE: ReadonlyMap<string, CompetitionRefusalCode> = new Map<
  string,
  CompetitionRefusalCode
>([
  ['INVALID_USERNAME_OR_PASSWORD', 'sign-in-refused'],
  ['INVALID_USERNAME', 'sign-in-refused'],
  ['USERNAME_TOO_SHORT', 'sign-in-refused'],
  ['USERNAME_TOO_LONG', 'sign-in-refused'],
  ['PASSWORD_TOO_LONG', 'sign-in-refused'],
  ['USERNAME_IS_ALREADY_TAKEN', 'pseudo-taken'],
  ['FAILED_TO_CREATE_USER', 'pseudo-taken'],
]);

// @FollowsBlueprint core-lookup-table
export function selectAccountRefusal(
  accountHandlingCode: string | null,
): CompetitionRefusalCode | null {
  return REFUSAL_BY_ACCOUNT_HANDLING_CODE.get(String(accountHandlingCode)) ?? null;
}
