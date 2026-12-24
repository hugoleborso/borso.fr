import type { PlacedBar, PlacedText, SeriesPlot } from './chart-drawing.types';
import { stackValues } from './chart-stack.utils';
import { hasRoomForNames, measureText, placeCategoryNames } from './chart-labels.utils';
import { placeBaselines, placeValueAxis, type AxisPlot, type ValuePlot } from './chart-scale.utils';

const HALF = 0.5;
const CAP_GAP = 4;
const SEGMENT_GAP = 2;
const THINNEST = 1;
const THICKEST = 36;
const BAND_SHARE = 0.75;

interface ColumnsLayout extends Pick<ValuePlot, 'left' | 'baseline' | 'ticks'> {
  readonly bars: readonly PlacedBar[];
  readonly texts: readonly PlacedText[];
}

function placeCappedPlot({ size, top, labelSize }: AxisPlot): ValuePlot {
  const { baseline, namesBaseline } = placeBaselines(size.height, labelSize);
  const ceiling = labelSize + CAP_GAP;
  const highest = Math.max(1, top);
  return {
    left: 0,
    baseline,
    namesBaseline,
    ticks: [],
    tickTexts: [],
    placeValue: (value) => baseline - (value / highest) * (baseline - ceiling),
  };
}

// @FollowsBlueprint utils-geometry
export function layoutColumns(plot: SeriesPlot): ColumnsLayout {
  const { size, categories, series, top, labelSize, writeValue } = plot;
  const roomForACap = measureText(writeValue(top), labelSize) + labelSize;
  const isCapped = hasRoomForNames(size) && roomForACap <= size.width / categories.length;
  const { left, baseline, namesBaseline, ticks, tickTexts, placeValue } = isCapped
    ? placeCappedPlot(plot)
    : placeValueAxis(plot, THINNEST);
  const band = (size.width - left) / categories.length;
  const width = Math.max(THINNEST, Math.min(THICKEST, band * BAND_SHARE));
  const columns = categories.map(({ key }, index) => {
    const middle = left + band * (index + HALF);
    const { segments, total, isCounted } = stackValues(series, index);
    const bars = segments.map((segment, rank): PlacedBar => {
      const bottom = placeValue(segment.from) - (rank === 0 ? 0 : SEGMENT_GAP);
      const height = Math.max(THINNEST, bottom - placeValue(segment.to));
      return {
        key: `${key} ${segment.key}`,
        color: segment.color,
        x: middle - width * HALF,
        y: bottom - height,
        width,
        height,
      };
    });
    const cap: PlacedText = {
      key: `cap ${key}`,
      text: writeValue(total),
      x: middle,
      y: placeValue(total) - CAP_GAP,
      anchor: 'middle',
      tone: 'value',
    };
    return { bars, caps: isCapped && isCounted ? [cap] : [] };
  });
  return {
    left,
    baseline,
    ticks,
    bars: columns.flatMap(({ bars }) => bars),
    texts: [
      ...tickTexts,
      ...columns.flatMap(({ caps }) => caps),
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
