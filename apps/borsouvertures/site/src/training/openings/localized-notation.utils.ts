import type { LocalizedText } from '@/training/training-card.types';

const PIECE_LETTERS = /[KQRBN]/g;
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
  if (plyIndex % PLIES_PER_FULL_MOVE === 0) return `${moveNumber}. `;
  return isFirst ? `${moveNumber}... ` : '';
}

export function formatLocalizedMove(san: string): LocalizedText {
  return { en: san, fr: translateSan(san) };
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
