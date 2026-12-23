interface LetterWidth {
  readonly ems: number;
  readonly letters: string;
}

const FRAUNCES_WIDTHS: readonly LetterWidth[] = [
  { ems: 0.35, letters: " '’.,:;|![ijl" },
  { ems: 0.45, letters: '"()]ft-I{}' },
  { ems: 0.5, letters: '/1\\^_rsz' },
  { ems: 0.55, letters: '7<>?Jce' },
  { ems: 0.6, letters: '+35=agovxy' },
  { ems: 0.65, letters: '$*24689FLSZbdhknpqu~' },
  { ems: 0.7, letters: '#0EPTY' },
  { ems: 0.75, letters: 'ABCVX' },
  { ems: 0.8, letters: '%&DGKNOQRU' },
  { ems: 0.9, letters: 'wH' },
  { ems: 1, letters: '@Mm' },
  { ems: 1.15, letters: 'W`' },
];
const WIDEST_LETTER_EMS = 1.25;
const ACCENTS = /\p{M}/gu;
const PARTS_WITH_THEIR_SPACE = /\s?[^\s?-]*[?-]?/g;

function listLetterWidths(text: string): readonly number[] {
  return Array.from(
    text.normalize('NFD').replace(ACCENTS, ''),
    (letter) =>
      FRAUNCES_WIDTHS.find(({ letters }) => letters.includes(letter))?.ems ?? WIDEST_LETTER_EMS,
  );
}

// @FollowsBlueprint utils-pure-module
export function estimateTextEms(text: string): number {
  return listLetterWidths(text).reduce((total, width) => total + width, 0);
}

export function countWrappedLines(text: string, roomEms: number): number {
  return Array.from(text.matchAll(PARTS_WITH_THEIR_SPACE), ([part]) => part).reduce(
    ({ lines, used }, part) => {
      const usedWithPart = used + estimateTextEms(part);
      if (usedWithPart <= roomEms) return { lines, used: usedWithPart };
      return listLetterWidths(part.trimStart()).reduce(
        (spot, width) =>
          spot.used + width <= roomEms
            ? { lines: spot.lines, used: spot.used + width }
            : { lines: spot.lines + 1, used: width },
        { lines: lines + 1, used: 0 },
      );
    },
    { lines: 0, used: roomEms },
  ).lines;
}
