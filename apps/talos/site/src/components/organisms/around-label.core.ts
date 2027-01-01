import type { Neighbour } from './around-layout.core';

export type LabelPart = 'title' | 'role';

export type MeasureText = (text: string, part: LabelPart) => number;

export interface WrappedLabel {
  readonly titleLines: readonly string[];
  readonly roleLines: readonly string[];
}

export const LABEL_FONT = {
  title: { weight: 600, size: 11 },
  role: { weight: 400, size: 11 },
} as const satisfies Record<LabelPart, { readonly weight: number; readonly size: number }>;

const FONT_FAMILY = "'Atkinson Hyperlegible Next', -apple-system, system-ui, sans-serif";
const LINE_FACTOR = 1.15;
const TITLE_LINE_HEIGHT = LABEL_FONT.title.size * LINE_FACTOR;
const ROLE_LINE_HEIGHT = LABEL_FONT.role.size * LINE_FACTOR;
const TITLE_LINES_MAX = 4;
const HALVING = 2;
const ELLIPSIS = '…';
const WORD_SEPARATOR = ' ';
const ROLE_SEPARATOR = ' · ';
const TRAILING_PARENTHESIS_PATTERN = / \([^()]*\)$/;

// @FollowsBlueprint core-view-projection
export function buildLabelFont(part: LabelPart, scale: number): string {
  const { weight, size } = LABEL_FONT[part];
  return `${String(weight)} ${String(size / scale)}px ${FONT_FAMILY}`;
}

export function joinRoleLine(role: string, dateLine: string): string {
  return [role, dateLine].filter((part) => part !== '').join(ROLE_SEPARATOR);
}

function countFittingLetters(
  word: string,
  isFitting: (text: string) => boolean,
  known = 1,
  limit = word.length,
): number {
  if (known >= limit) return known;
  const tried = Math.ceil((known + limit) / HALVING);
  return isFitting(word.slice(0, tried))
    ? countFittingLetters(word, isFitting, tried, limit)
    : countFittingLetters(word, isFitting, known, tried - 1);
}

function splitWideWord(word: string, isFitting: (text: string) => boolean): string[] {
  if (word.length <= 1 || isFitting(word)) return [word];
  const count = countFittingLetters(word, isFitting);
  return [word.slice(0, count), ...splitWideWord(word.slice(count), isFitting)];
}

function wrapWords(text: string, isFitting: (text: string) => boolean): string[] {
  return text
    .split(WORD_SEPARATOR)
    .flatMap((word) => splitWideWord(word, isFitting))
    .reduce<string[]>((lines, word) => {
      const longer = [...lines.slice(-1), word].join(WORD_SEPARATOR);
      return isFitting(longer) ? [...lines.slice(0, -1), longer] : [...lines, word];
    }, []);
}

function shortenLine(line: string, isFitting: (text: string) => boolean): string {
  const shortened = `${line}${ELLIPSIS}`;
  return line === '' || isFitting(shortened)
    ? shortened
    : shortenLine(line.slice(0, -1), isFitting);
}

function shortenLines(lines: readonly string[], isFitting: (text: string) => boolean): string[] {
  if (lines.length <= TITLE_LINES_MAX) return [...lines];
  return lines
    .slice(0, TITLE_LINES_MAX)
    .map((line, index) => (index === TITLE_LINES_MAX - 1 ? shortenLine(line, isFitting) : line));
}

export function wrapLabel(
  neighbour: Pick<Neighbour, 'title' | 'role' | 'dateLine'>,
  room: number,
  measureText: MeasureText,
): WrappedLabel {
  const buildFitTest =
    (part: LabelPart) =>
    (text: string): boolean =>
      measureText(text, part) <= room;
  const roleLine = joinRoleLine(neighbour.role, neighbour.dateLine);
  const roleParts = buildFitTest('role')(roleLine)
    ? [roleLine]
    : [neighbour.role, neighbour.dateLine];
  return {
    titleLines: shortenLines(
      wrapWords(neighbour.title.replace(TRAILING_PARENTHESIS_PATTERN, ''), buildFitTest('title')),
      buildFitTest('title'),
    ),
    roleLines: roleParts
      .filter((part) => part !== '')
      .flatMap((part) => wrapWords(part, buildFitTest('role'))),
  };
}

export function measureLabelHeight(label: WrappedLabel): number {
  return label.titleLines.length * TITLE_LINE_HEIGHT + label.roleLines.length * ROLE_LINE_HEIGHT;
}

export function measureLabelWidth(label: WrappedLabel, measureText: MeasureText): number {
  return Math.max(
    ...label.titleLines.map((line) => measureText(line, 'title')),
    ...label.roleLines.map((line) => measureText(line, 'role')),
  );
}

export interface LabelLine {
  readonly part: LabelPart;
  readonly text: string;
  readonly top: number;
}

export function layLabelLines(label: WrappedLabel): LabelLine[] {
  const titleHeight = label.titleLines.length * TITLE_LINE_HEIGHT;
  return [
    ...label.titleLines.map((text, index): LabelLine => ({
      part: 'title',
      text,
      top: index * TITLE_LINE_HEIGHT,
    })),
    ...label.roleLines.map((text, index): LabelLine => ({
      part: 'role',
      text,
      top: titleHeight + index * ROLE_LINE_HEIGHT,
    })),
  ];
}

export interface LabelBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export function isOverlapping(box: LabelBox, other: LabelBox): boolean {
  return (
    box.left < other.right &&
    other.left < box.right &&
    box.top < other.bottom &&
    other.top < box.bottom
  );
}
