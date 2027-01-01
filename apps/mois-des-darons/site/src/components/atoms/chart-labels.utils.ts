import type { ElementSize } from '../../lib/element-size.core';
import type { ChartCategory, PlacedText } from './chart-drawing.types';

const HALF = 0.5;
const ELLIPSIS = '…';
const PLAIN_SHARE = 0.58;
const LETTER_SHARES = [
  { letters: /[ijl|.,;:!'’ \u{A0}\u{202F}]/u, share: 0.27 },
  { letters: /[frt()-]/u, share: 0.35 },
  { letters: /[mwMWŒœ%…↑→]/u, share: 0.95 },
  { letters: /\p{Lu}/u, share: 0.74 },
] as const;
const SMALL_LABEL = 12;
const LARGE_LABEL = 14;
const LARGE_CHART = { width: 420, height: 190 };
const NAME_GAP = 5;
const NAMES_FROM = 44;
const BASELINE_SHARE = 0.36;

function measureLetter(letter: string): number {
  return LETTER_SHARES.find(({ letters }) => letters.test(letter))?.share ?? PLAIN_SHARE;
}

// @FollowsBlueprint utils-geometry
export function measureText(text: string, labelSize: number): number {
  return Array.from(text).reduce((width, letter) => width + measureLetter(letter), 0) * labelSize;
}

export function measureWidest(texts: readonly string[], labelSize: number): number {
  return Math.max(0, ...texts.map((text) => measureText(text, labelSize)));
}

export function cutText(text: string, room: number, labelSize: number): string {
  if (measureText(text, labelSize) <= room) return text;
  const letters = Array.from(text);
  const fitting = letters
    .map(
      (_, index) =>
        measureText(`${letters.slice(0, index).join('')}${ELLIPSIS}`, labelSize) <= room,
    )
    .lastIndexOf(true);
  return `${letters.slice(0, Math.max(1, fitting)).join('').trimEnd()}${ELLIPSIS}`;
}

export function selectLabelSize({ width, height }: ElementSize): number {
  return width >= LARGE_CHART.width && height >= LARGE_CHART.height ? LARGE_LABEL : SMALL_LABEL;
}

export function hasRoomForNames({ height }: ElementSize): boolean {
  return height >= NAMES_FROM;
}

export function centerBaseline(middle: number, labelSize: number): number {
  return middle + labelSize * BASELINE_SHARE;
}

interface NameRow {
  readonly categories: readonly ChartCategory[];
  readonly left: number;
  readonly right: number;
  readonly baseline: number | null;
  readonly labelSize: number;
}

interface WrittenCategory {
  readonly key: string;
  readonly text: string;
}

export function placeCategoryNames({
  categories,
  left,
  right,
  baseline,
  labelSize,
}: NameRow): readonly PlacedText[] {
  if (baseline === null) return [];
  const band = (right - left) / categories.length;
  const lengths = Math.max(0, ...categories.map(({ names }) => names.length));
  const candidates = Array.from({ length: lengths }, (_, length) =>
    categories.map(({ key, names }) => ({
      key,
      text: names[Math.min(length, names.length - 1)] ?? '',
    })),
  );
  const measureRow = (row: readonly WrittenCategory[]) =>
    measureWidest(
      row.map(({ text }) => text),
      labelSize,
    ) + NAME_GAP;
  const written = candidates.find((row) => measureRow(row) <= band) ?? candidates.at(-1) ?? [];
  const step = Math.max(1, Math.ceil(measureRow(written) / band));
  return written.flatMap(({ key, text }, index) => {
    if (index % step !== 0) return [];
    const halfWidth = measureText(text, labelSize) * HALF;
    return [
      {
        key,
        text,
        x: Math.max(halfWidth, Math.min(right - halfWidth, left + band * (index + HALF))),
        y: baseline,
        anchor: 'middle',
        tone: 'name',
      },
    ];
  });
}
