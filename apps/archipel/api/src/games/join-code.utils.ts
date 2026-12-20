export const JOIN_CODE_LENGTH = 5;
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const CHARACTERS_OUTSIDE_A_JOIN_CODE = /[^A-Z0-9]/gu;

// @FollowsBlueprint utils-code-from-an-injected-draw
export function buildJoinCode(draw: () => number): string {
  let code = '';
  for (let position = 0; position < JOIN_CODE_LENGTH; position += 1) {
    const index = Math.floor(draw() * JOIN_CODE_ALPHABET.length);
    code += JOIN_CODE_ALPHABET.charAt(index);
  }
  return code;
}

export function normalizeJoinCode(raw: string): string {
  return raw.toUpperCase().replaceAll(CHARACTERS_OUTSIDE_A_JOIN_CODE, '');
}
