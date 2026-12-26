import type { Dimension, Measure } from '@domain/board.types';
import type { SeriesColor } from '../series-color.types';
import type { ValueGroup } from './board-series.core';

export type TapEffect = 'open' | 'pick';

// @FollowsBlueprint domain-types-module
export interface ValuesRow {
  readonly key: string;
  readonly color: SeriesColor | null;
  readonly name: string;
  readonly figures: readonly string[];
  readonly tapEffect: TapEffect | null;
}

export interface ValuesTable {
  readonly headings: readonly string[];
  readonly rows: readonly ValuesRow[];
}

export interface ReadValues {
  readonly opened: ValuesRow | null;
  readonly pickedKey: string | null;
  readonly table: ValuesTable;
}

export type ValuesReader = (position: number, openedKey: string | null) => ReadValues;

export interface ValuesWriting {
  readonly nameDimension: (dimension: Dimension) => string;
  readonly nameMeasure: (measure: Measure) => string;
  readonly nameShare: () => string;
  readonly nameValue: (dimension: Dimension, value: string) => string;
  readonly nameGroup: (dimension: Dimension, group: ValueGroup) => string;
  readonly writeFigure: (measure: Measure, value: number | null) => string;
  readonly writeShare: (value: number, total: number) => string;
}
