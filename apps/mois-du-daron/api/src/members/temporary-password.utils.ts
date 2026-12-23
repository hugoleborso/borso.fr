const TEMPORARY_PASSWORD_LENGTH = 12;
export const TEMPORARY_PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

// @FollowsBlueprint utils-code-from-an-injected-draw
export function buildTemporaryPassword(drawBelow: (exclusiveMaximum: number) => number): string {
  let password = '';
  for (let position = 0; position < TEMPORARY_PASSWORD_LENGTH; position += 1) {
    password += TEMPORARY_PASSWORD_ALPHABET.charAt(drawBelow(TEMPORARY_PASSWORD_ALPHABET.length));
  }
  return password;
}
