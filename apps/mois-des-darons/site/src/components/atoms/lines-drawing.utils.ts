import type { SeriesColor } from '../../lib/series-color.types';
import { placeCategoryNames } from './chart-labels.utils';
import { placeValueAxis, type ValuePlot } from './chart-scale.utils';
import type { PlacedText, SeriesPlot } from './chart-drawing.types';

const HALF = 0.5;

interface Spot {
  readonly x: number;
  readonly y: number;
}

interface PlacedLine {
  readonly key: string;
  readonly color: SeriesColor;
  readonly points: string;
  readonly end: Spot;
}

interface LinesLayout extends Pick<ValuePlot, 'left' | 'baseline' | 'ticks'> {
  readonly lines: readonly PlacedLine[];
  readonly texts: readonly PlacedText[];
}

// @FollowsBlueprint utils-geometry
export function layoutLines(plot: SeriesPlot): LinesLayout {
  const { size, categories, series, labelSize } = plot;
  const { left, baseline, namesBaseline, ticks, tickTexts, placeValue } = placeValueAxis(plot);
  const band = (size.width - left) / categories.length;
  const lines = series.flatMap(({ key, color, values }) => {
    const spots = values.flatMap((value, index) =>
      value === null ? [] : [{ x: left + band * (index + HALF), y: placeValue(value) }],
    );
    const end = spots.at(-1);
    if (end === undefined) return [];
    return [{ key, color, points: spots.map(({ x, y }) => `${x},${y}`).join(' '), end }];
  });
  return {
    left,
    baseline,
    ticks,
    lines,
    texts: [
      ...tickTexts,
      ...placeCategoryNames({
        categories,
        left,
        right: size.width,
        baseline: namesBaseline,
        labelSize,
      }),
    ],
  };
}
