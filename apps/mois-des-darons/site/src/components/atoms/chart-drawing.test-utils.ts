import { expect } from 'vitest';
import type { ElementSize } from '../../lib/element-size.core';
import type { ChartCategory, ChartSeries, PlacedText } from './chart-drawing.types';
import { measureText } from './chart-labels.utils';

const HALF = 0.5;
const ROUNDING = 0.01;
const DESCENT_SHARE = 0.2;

export const CHART_SIZES: readonly ElementSize[] = [
  { width: 155, height: 90 },
  { width: 340, height: 90 },
  { width: 340, height: 210 },
  { width: 960, height: 400 },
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
