import type { ElementSize } from '../../lib/element-size.core';
import type { SeriesColor } from '../../lib/series-color.types';

export interface ChartCategory {
  readonly key: string;
  readonly names: readonly string[];
}

export interface ChartSeries {
  readonly key: string;
  readonly color: SeriesColor;
  readonly values: readonly (number | null)[];
}

export interface SeriesFocus {
  readonly focusedKey: string | null;
  readonly onFocus: (key: string | null) => void;
}

export interface FocusableDrawing {
  readonly label: string;
  readonly focus: SeriesFocus | null;
}

export interface ChartWriting {
  readonly labelSize: number;
  readonly writeValue: (value: number) => string;
  readonly writeRest: (count: number) => string;
}

export interface SeriesPlot extends Omit<ChartWriting, 'writeRest'> {
  readonly size: ElementSize;
  readonly categories: readonly ChartCategory[];
  readonly series: readonly ChartSeries[];
  readonly top: number;
}

export type TextTone = 'name' | 'value' | 'on-dark' | 'floating';

// @FollowsBlueprint domain-types-module
export interface PlacedText {
  readonly key: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
  readonly tone: TextTone;
}

export interface PlacedBar {
  readonly key: string;
  readonly color: SeriesColor;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CrossingAxis {
  readonly categories: readonly ChartCategory[];
  readonly isOrdered: boolean;
}

export interface CrossingPlot extends ChartWriting {
  readonly size: ElementSize;
  readonly columns: CrossingAxis;
  readonly rows: CrossingAxis;
  readonly values: readonly (readonly (number | null)[])[];
  readonly top: number;
}
