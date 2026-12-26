interface LetterWidth {
  readonly ems: number;
  readonly letters: string;
}

const PAYTONE_ONE_WIDTHS: readonly LetterWidth[] = [
  { ems: 0.2, letters: ' ' },
  { ems: 0.25, letters: "'" },
  { ems: 0.3, letters: ',.:;|’' },
  { ems: 0.35, letters: '!Ij' },
  { ems: 0.4, letters: '-fil' },
  { ems: 0.45, letters: '"()1J[]rt' },
  { ems: 0.5, letters: '*/?\\_csz{}' },
  { ems: 0.55, letters: '$2357LZ' },
  { ems: 0.6, letters: '#+689<=>CEFSTY^`evx~' },
  { ems: 0.65, letters: '4PXkou' },
  { ems: 0.7, letters: '0GRVabdhnpqy' },
  { ems: 0.75, letters: '&ABDKg' },
  { ems: 0.8, letters: 'HNOQU' },
  { ems: 0.9, letters: '%@Mw' },
  { ems: 1, letters: 'W' },
  { ems: 1.05, letters: 'm' },
];
const WIDEST_LETTER_EMS = 1.25;
const ACCENTS = /\p{M}/gu;
const FIGTREE_SHARE = 0.9;
const BREAKS_AFTER_A_WORD = /(?<=[\s-])/;
const PARTS_WITH_THEIR_SPACE = /\s?[^\s?-]*[?-]?/g;

function listLetterWidths(text: string): readonly number[] {
  return Array.from(
    text.normalize('NFD').replace(ACCENTS, ''),
    (letter) =>
      PAYTONE_ONE_WIDTHS.find(({ letters }) => letters.includes(letter))?.ems ?? WIDEST_LETTER_EMS,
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

export function measureTwoLineEms(name: string): number {
  const words = name.split(BREAKS_AFTER_A_WORD);
  const lineEms = words.map((_word, index) => {
    const [above, under] = [words.slice(0, index), words.slice(index)];
    const lines = [above, under].map((line) => estimateTextEms(line.join('').trimEnd()));
    return Math.max(...lines);
  });
  return Math.min(...lineEms) * FIGTREE_SHARE;
}
