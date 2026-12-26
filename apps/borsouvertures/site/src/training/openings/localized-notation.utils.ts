import type { LocalizedText } from '@/training/training-card.types';

export const NO_BREAK_SPACE = '\u00a0';

const PIECE_LETTERS = /[KQRBN]/g;
const MOVE_IN_A_NAME =
  /(?<![A-Za-z\d])(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|(?:[a-h]x)?[a-h][18]=[QRBN])(?![A-Za-z\d])/g;
const PLIES_PER_FULL_MOVE = 2;
const MOVE_SEPARATOR = ' ';

const FRENCH_LETTER_BY_PIECE: ReadonlyMap<string, string> = new Map([
  ['K', 'R'],
  ['Q', 'D'],
  ['R', 'T'],
  ['B', 'F'],
  ['N', 'C'],
]);

function translateSan(san: string): string {
  return san.replace(PIECE_LETTERS, (letter) => String(FRENCH_LETTER_BY_PIECE.get(letter)));
}

function formatMoveNumber(plyIndex: number, isFirst: boolean): string {
  const moveNumber = String(Math.floor(plyIndex / PLIES_PER_FULL_MOVE) + 1);
  if (plyIndex % PLIES_PER_FULL_MOVE === 0) return `${moveNumber}.${NO_BREAK_SPACE}`;
  return isFirst ? `${moveNumber}...${NO_BREAK_SPACE}` : '';
}

export function formatLocalizedMove(san: string): LocalizedText {
  return { en: san, fr: translateSan(san) };
}

export function formatLocalizedName(name: string): LocalizedText {
  return { en: name, fr: name.replace(MOVE_IN_A_NAME, translateSan) };
}

// @FollowsBlueprint utils-formatter
export function formatLocalizedMoves(
  movesSan: readonly string[],
  firstPlyIndex: number,
): LocalizedText {
  const english = movesSan
    .map((san, index) => `${formatMoveNumber(firstPlyIndex + index, index === 0)}${san}`)
    .join(MOVE_SEPARATOR);
  return formatLocalizedMove(english);
}
