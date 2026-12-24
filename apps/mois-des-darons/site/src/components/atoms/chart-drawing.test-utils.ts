import { expect } from 'vitest';
import type { ElementSize } from '../../lib/element-size.core';
import type { ChartCategory, ChartSeries, CrossingPlot, PlacedText } from './chart-drawing.types';
import { measureText } from './chart-labels.utils';

const HALF = 0.5;
const ROUNDING = 0.01;
const DESCENT_SHARE = 0.2;
const TENTHS = 10;

export const CHART_SIZES: readonly ElementSize[] = [
  { width: 155, height: 90 },
  { width: 340, height: 90 },
  { width: 340, height: 210 },
  { width: 960, height: 400 },
];

export const LOW_SIZES: readonly ElementSize[] = [
  { width: 335, height: 54 },
  { width: 280, height: 62 },
  { width: 335, height: 32 },
  { width: 185, height: 32 },
];

export const DAYS: readonly ChartCategory[] = Array.from({ length: 31 }, (_, index) => ({
  key: String(index + 1),
  names: [`${index + 1} janvier`, String(index + 1)],
}));

export const WEEKDAYS: readonly ChartCategory[] = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
].map((name) => ({ key: name, names: [name, `${name.slice(0, 3)}.`, name.charAt(0)] }));

export const TASKS: readonly ChartCategory[] = [
  'Aller courir',
  'Prendre rendez-vous chez le dentiste',
  'Se coucher avant 23 h',
  'Faire les courses',
  'Appeler ses parents',
  "Boire un verre d'eau au réveil",
  'Changer les draps',
  'Trier ses papiers',
  'Cuisiner un vrai repas',
].map((name) => ({ key: name, names: [name] }));

export function buildSeries(
  values: readonly (number | null)[],
  color: ChartSeries['color'] = '1',
): ChartSeries {
  return { key: color, color, values };
}

export const MEMBERS: readonly ChartCategory[] = [
  'Moustache',
  'Grand Daron',
  'Perceuse',
  'Pantoufle',
  'Barbecue',
  'Tondeuse',
  'Claquette',
  'Bricole',
].map((name) => ({ key: name, names: [name] }));

export function buildCrossingPlot(overrides: Partial<CrossingPlot> = {}): CrossingPlot {
  const { rows = { categories: MEMBERS.slice(0, 2), isOrdered: false } } = overrides;
  const { columns = { categories: WEEKDAYS, isOrdered: true } } = overrides;
  return {
    size: { width: 340, height: 210 },
    labelSize: 12,
    columns,
    rows,
    values: rows.categories.map((_row, row) =>
      columns.categories.map((_column, column) => (row + 1) * column),
    ),
    top: rows.categories.length * (columns.categories.length - 1),
    writeValue: String,
    writeRest: (count) => `et ${count} autres`,
    ...overrides,
  };
}

const round = (value: number): number => Math.round(value * TENTHS) / TENTHS;

export function describeTexts(texts: readonly PlacedText[]): readonly string[] {
  return texts.map(
    ({ key, text, x, y, anchor, tone }) =>
      `${key} | ${text} | ${round(x)},${round(y)} ${anchor} ${tone}`,
  );
}

export function describeNumbers(numbers: Readonly<Record<string, unknown>>): string {
  return Object.values(numbers)
    .map((value) => (typeof value === 'number' ? round(value) : String(value)))
    .join(' ');
}

function measureLeft({ text, x, anchor }: PlacedText, labelSize: number): number {
  const width = measureText(text, labelSize);
  return { start: x, middle: x - width * HALF, end: x - width }[anchor];
}

// @FollowsBlueprint test-fixtures-object-mother
export function expectReadableTexts(
  texts: readonly PlacedText[],
  size: ElementSize,
  labelSize: number,
): void {
  const boxes = texts.map((placed) => {
    const left = measureLeft(placed, labelSize);
    const { text, y } = placed;
    return {
      text,
      left,
      right: left + measureText(text, labelSize),
      top: y - labelSize * (1 - DESCENT_SHARE),
      bottom: y + labelSize * DESCENT_SHARE,
    };
  });
  const outside = boxes.filter(
    ({ left, right, top, bottom }) =>
      left < -ROUNDING ||
      right > size.width + ROUNDING ||
      top < -labelSize * DESCENT_SHARE ||
      bottom > size.height + labelSize * DESCENT_SHARE,
  );
  const touching = boxes.flatMap((box, index) =>
    boxes
      .slice(index + 1)
      .filter(
        (other) =>
          box.left < other.right - ROUNDING &&
          other.left < box.right - ROUNDING &&
          box.top < other.bottom - ROUNDING &&
          other.top < box.bottom - ROUNDING,
      )
      .map((other) => `${box.text} / ${other.text}`),
  );
  expect(outside.map(({ text }) => text)).toEqual([]);
  expect(touching).toEqual([]);
}
