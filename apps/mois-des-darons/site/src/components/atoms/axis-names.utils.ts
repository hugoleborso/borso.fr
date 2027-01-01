import type { CrossingAxis } from './chart-drawing.types';
import { cutText, measureWidest } from './chart-labels.utils';

const HALF = 0.5;
const NAME_GAP = 6;
const LEGIBLE_NAME_SHARE = 4;

interface AxisName {
  readonly key: string;
  readonly index: number;
  readonly text: string;
}

export interface AxisNames {
  readonly shown: number;
  readonly hidden: number;
  readonly names: readonly AxisName[];
}

interface NameLimits {
  readonly capacity: number;
  readonly room: number;
  readonly labelSize: number;
}

interface Spread {
  readonly center: number;
  readonly room: number;
}

// @FollowsBlueprint utils-geometry
export function spreadApart<Item extends Spread>(
  wanted: readonly Item[],
  { from, to }: { readonly from: number; readonly to: number },
): readonly Item[] {
  let ceiling = to;
  const pushedBack = [...wanted].reverse().map((item) => {
    const center = Math.min(item.center, ceiling - item.room * HALF);
    ceiling = center - item.room * HALF;
    return { ...item, center };
  });
  let floor = from;
  return [...pushedBack].reverse().map((item) => {
    const center = Math.max(item.center, floor + item.room * HALF);
    floor = center + item.room * HALF;
    return { ...item, center };
  });
}

function writeAxis(
  { categories, isOrdered }: CrossingAxis,
  room: number,
  labelSize: number,
): readonly string[] {
  const lengths = Math.max(1, ...categories.map(({ names }) => names.length));
  const candidates = Array.from({ length: lengths }, (_, length) =>
    categories.map(({ names }) => names[Math.min(length, names.length - 1)] ?? ''),
  );
  const fitting = candidates.find((texts) => measureWidest(texts, labelSize) <= room);
  if (fitting !== undefined) return fitting;
  const shortest = candidates.slice(-1).flat();
  return isOrdered ? shortest : shortest.map((text) => cutText(text, room, labelSize));
}

export function measureAxis(axis: CrossingAxis, room: number, labelSize: number): number {
  return measureWidest(writeAxis(axis, room, labelSize), labelSize);
}

interface NameChoice {
  readonly shown: number;
  readonly step: number;
  readonly room: number;
  readonly labelSize: number;
}

function nameCategories(
  { categories, isOrdered }: CrossingAxis,
  { shown, step, room, labelSize }: NameChoice,
): AxisNames {
  const kept = categories.slice(0, shown);
  const texts = writeAxis({ categories: kept, isOrdered }, room, labelSize);
  return {
    shown,
    hidden: categories.length - shown,
    names: kept
      .flatMap(({ key }, index) =>
        texts.slice(index, index + 1).map((text) => ({ key, index, text })),
      )
      .filter(({ index }) => index % step === 0),
  };
}

export function planAxisNames(
  axis: CrossingAxis,
  { capacity, room, labelSize }: NameLimits,
): AxisNames {
  const count = axis.categories.length;
  const fitting = Math.max(1, Math.floor(capacity));
  if (axis.isOrdered) {
    const step = Math.ceil(count / fitting);
    return nameCategories(axis, { shown: count, step, room, labelSize });
  }
  const shown = count <= fitting ? count : Math.max(1, fitting - 1);
  return nameCategories(axis, { shown, step: 1, room, labelSize });
}

export interface ColumnNames extends AxisNames {
  readonly lines: number;
}

interface ColumnLimits {
  readonly width: number;
  readonly mostLines: number;
  readonly labelSize: number;
}

function planOrderedColumns(axis: CrossingAxis, { width, labelSize }: ColumnLimits): ColumnNames {
  const shown = axis.categories.length;
  const band = width / shown;
  const widest = measureAxis(axis, band - NAME_GAP, labelSize);
  const step = Math.ceil((widest + NAME_GAP) / band);
  return { ...nameCategories(axis, { shown, step, room: widest, labelSize }), lines: 1 };
}

export function planColumnNames(axis: CrossingAxis, limits: ColumnLimits): ColumnNames {
  if (axis.isOrdered) return planOrderedColumns(axis, limits);
  const { width, mostLines, labelSize } = limits;
  const count = axis.categories.length;
  const widest = measureAxis(axis, width, labelSize);
  const legible = Math.min(widest, labelSize * LEGIBLE_NAME_SHARE) + NAME_GAP;
  const lines = (widest + NAME_GAP) * count <= width ? 1 : mostLines;
  const shown = Math.min(count, lines * Math.max(1, Math.floor(width / legible)));
  const room = width / Math.ceil(shown / lines) - NAME_GAP;
  return { ...nameCategories(axis, { shown, step: 1, room, labelSize }), lines };
}
