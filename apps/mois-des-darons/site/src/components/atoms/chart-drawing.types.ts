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

// @FollowsBlueprint domain-types-module
export interface PlacedText {
  readonly key: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly anchor: 'start' | 'middle' | 'end';
  readonly tone: 'name' | 'value';
}

export interface PlacedBar {
  readonly key: string;
  readonly color: SeriesColor;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
