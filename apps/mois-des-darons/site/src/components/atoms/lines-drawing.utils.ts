import type { SeriesColor } from '../../lib/series-color.types';
import { placeCategoryNames } from './chart-labels.utils';
import { placeValueAxis, type ValuePlot } from './chart-scale.utils';
import type { PlacedText, SeriesPlot } from './chart-drawing.types';

const HALF = 0.5;
const FARTHEST_TAP = 32;
const POINT_ROOM = 5;

interface Spot {
  readonly x: number;
  readonly y: number;
}

interface PlacedLine {
  readonly key: string;
  readonly color: SeriesColor;
  readonly spots: readonly Spot[];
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
  const { left, baseline, namesBaseline, ticks, tickTexts, placeValue } = placeValueAxis(
    plot,
    POINT_ROOM,
  );
  const width = size.width - left;
  const band = Math.min(
    width / categories.length,
    (width - POINT_ROOM) / (categories.length - HALF),
  );
  const lines = series.flatMap(({ key, color, values }) => {
    const spots = values.flatMap((value, index) =>
      value === null ? [] : [{ x: left + band * (index + HALF), y: placeValue(value) }],
    );
    const end = spots.at(-1);
    if (end === undefined) return [];
    return [{ key, color, spots, points: spots.map(({ x, y }) => `${x},${y}`).join(' '), end }];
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
        right: left + band * categories.length,
        baseline: namesBaseline,
        labelSize,
      }),
    ],
  };
}

function measureDistance(spot: Spot, start: Spot, end: Spot): number {
  const across = end.x - start.x;
  const down = end.y - start.y;
  const length = Math.hypot(across, down);
  const reached =
    length === 0
      ? 0
      : ((spot.x - start.x) * across + (spot.y - start.y) * down) / (length * length);
  const share = Math.min(1, Math.max(0, reached));
  return Math.hypot(spot.x - start.x - share * across, spot.y - start.y - share * down);
}

export function findTappedLine(
  lines: readonly Pick<PlacedLine, 'key' | 'spots'>[],
  tap: Spot,
): string | null {
  const [closest] = lines
    .map(({ key, spots }) => ({
      key,
      distance: Math.min(
        // Stryker disable next-line ArithmeticOperator: equivalent mutant, joining each point to the one before draws the same segments.
        ...spots.map((spot, index) => measureDistance(tap, spot, spots[index + 1] ?? spot)),
      ),
    }))
    .toSorted((left, right) => left.distance - right.distance);
  return closest !== undefined && closest.distance <= FARTHEST_TAP ? closest.key : null;
}
