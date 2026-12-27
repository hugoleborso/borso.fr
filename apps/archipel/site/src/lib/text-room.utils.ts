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
const FIGTREE_WITH_PAYTONE_DIGITS_WIDTHS: readonly LetterWidth[] = [
  { ems: 0.25, letters: " ',.`il’" },
  { ems: 0.3, letters: ':;Ij|' },
  { ems: 0.35, letters: '![]' },
  { ems: 0.4, letters: '"()frt{}' },
  { ems: 0.45, letters: '-/1\\_' },
  { ems: 0.5, letters: '*sz' },
  { ems: 0.55, letters: '2357?FJLacekvx' },
  { ems: 0.6, letters: '$689EPT^bdghnopquy' },
  { ems: 0.65, letters: '#&+4<=>BKRSYZ~' },
  { ems: 0.7, letters: '0ADX' },
  { ems: 0.75, letters: 'CGHUV' },
  { ems: 0.8, letters: 'NOQ' },
  { ems: 0.85, letters: '%w' },
  { ems: 0.9, letters: 'Mm' },
  { ems: 1, letters: '@W' },
];
const WIDEST_LETTER_EMS = 1.25;
const ACCENTS = /\p{M}/gu;
const ROUNDING_EMS = 1e-6;
const WHOLE_LINE = 100;
const TWO_LINES = 2;
const READABLE_PIXELS = 12;
const LEAST_GAIN_OF_A_CUT = 1.25;
const BREAKS_AFTER_A_WORD = /(?<=[\s-])/;
const PARTS_WITH_THEIR_SPACE = /\s?[^\s?-]*[?-]?/g;

function listLetterWidths(text: string, font: readonly LetterWidth[]): readonly number[] {
  return Array.from(
    text.normalize('NFD').replace(ACCENTS, ''),
    (letter) => font.find(({ letters }) => letters.includes(letter))?.ems ?? WIDEST_LETTER_EMS,
  );
}

// @FollowsBlueprint utils-pure-module
export function estimateTextEms(
  text: string,
  font: readonly LetterWidth[] = PAYTONE_ONE_WIDTHS,
): number {
  return listLetterWidths(text, font).reduce((total, width) => total + width, 0);
}

export function countWrappedLines(
  text: string,
  roomEms: number,
  font: readonly LetterWidth[] = PAYTONE_ONE_WIDTHS,
): number {
  return Array.from(text.matchAll(PARTS_WITH_THEIR_SPACE), ([part]) => part).reduce(
    ({ lines, used }, part) => {
      const usedWithPart = used + estimateTextEms(part, font);
      if (usedWithPart <= roomEms) return { lines, used: usedWithPart };
      return listLetterWidths(part.trimStart(), font).reduce(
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
    const lines = [above, under].map((line) =>
      estimateTextEms(line.join('').trimEnd(), FIGTREE_WITH_PAYTONE_DIGITS_WIDTHS),
    );
    return Math.max(...lines);
  });
  return Math.min(...lineEms);
}

function measureBrokenLineEms(name: string): number {
  const font = FIGTREE_WITH_PAYTONE_DIGITS_WIDTHS;
  const widths = listLetterWidths(name, font);
  const total = widths.reduce((sum, width) => sum + width, 0);
  const rooms = widths.map((_width, index) => {
    const above = widths.slice(0, index).reduce((sum, width) => sum + width, 0);
    return Math.max(above, total - above) + ROUNDING_EMS;
  });
  return Math.min(...rooms.filter((room) => countWrappedLines(name, room, font) <= TWO_LINES));
}

export function fitFontInTwoLines(name: string, most: string): string {
  const [wholeEms, brokenEms] = [measureTwoLineEms(name), measureBrokenLineEms(name)];
  const whole = `min(${WHOLE_LINE / wholeEms}cqw, ${most})`;
  // Stryker disable next-line EqualityOperator: equivalent mutant, the rounding in the broken width keeps the two sides from ever being equal.
  if (wholeEms < brokenEms * LEAST_GAIN_OF_A_CUT) return whole;
  return `max(${whole}, min(${WHOLE_LINE / brokenEms}cqw, ${READABLE_PIXELS}px))`;
}
