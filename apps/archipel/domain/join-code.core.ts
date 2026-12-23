export const JOIN_CODE_LENGTH = 5;
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const CHARACTERS_OUTSIDE_A_JOIN_CODE = /[^A-Z0-9]/gu;

// @FollowsBlueprint core-decision
export function normalizeJoinCode(raw: string): string {
  return raw.toUpperCase().replaceAll(CHARACTERS_OUTSIDE_A_JOIN_CODE, '');
}

export function isCompleteJoinCode(code: string): boolean {
  return code.length === JOIN_CODE_LENGTH;
}
