export type TypeFace = 'fraunces' | 'figtree';

interface LetterWidth {
  readonly ems: number;
  readonly letters: string;
}

const LETTER_WIDTHS: Readonly<Record<TypeFace, readonly LetterWidth[]>> = {
  fraunces: [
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
  ],
  figtree: [
    { ems: 0.25, letters: 'ijl' },
    { ems: 0.3, letters: " !',.:;I’" },
    { ems: 0.35, letters: '\\`ft|' },
    { ems: 0.4, letters: '()/[]r{}' },
    { ems: 0.5, letters: '"^_' },
    { ems: 0.55, letters: '?ksx' },
    { ems: 0.6, letters: 'FJLacehnouvyz' },
    { ems: 0.65, letters: '#$&*+-0123456789<=>EPRSTZbdgpq~' },
    { ems: 0.7, letters: 'BKXY' },
    { ems: 0.75, letters: 'ACDGHUV' },
    { ems: 0.8, letters: 'NOQ' },
    { ems: 0.85, letters: 'w' },
    { ems: 0.9, letters: 'm' },
    { ems: 0.95, letters: 'M' },
    { ems: 1, letters: '%@' },
    { ems: 1.05, letters: 'W' },
  ],
};
const WIDEST_LETTER_EMS = 1.15;
const ACCENTS = /\p{M}/gu;
const UNBREAKABLE_PARTS = /[^\s?-]+[?-]?/g;
const PARTS_WITH_THEIR_SPACE = /\s?[^\s?-]*[?-]?/g;

function listLetterWidths(text: string, face: TypeFace): readonly number[] {
  return Array.from(
    text.normalize('NFD').replace(ACCENTS, ''),
    (letter) =>
      LETTER_WIDTHS[face].find(({ letters }) => letters.includes(letter))?.ems ?? WIDEST_LETTER_EMS,
  );
}

// @FollowsBlueprint utils-pure-module
export function estimateTextEms(text: string, face: TypeFace): number {
  return listLetterWidths(text, face).reduce((total, width) => total + width, 0);
}

export function estimateLongestPartEms(text: string, face: TypeFace): number {
  return Math.max(
    0,
    ...Array.from(text.matchAll(UNBREAKABLE_PARTS), ([part]) => estimateTextEms(part, face)),
  );
}

export function countWrappedLines(text: string, face: TypeFace, roomEms: number): number {
  return Array.from(text.matchAll(PARTS_WITH_THEIR_SPACE), ([part]) => part).reduce(
    ({ lines, used }, part) => {
      const usedWithPart = used + estimateTextEms(part, face);
      if (usedWithPart <= roomEms) return { lines, used: usedWithPart };
      return listLetterWidths(part.trimStart(), face).reduce(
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
