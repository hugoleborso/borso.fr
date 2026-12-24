import { HEAT_STEPS, type HeatStep } from '../../lib/heat-step.core';
import type { CrossingPlot, PlacedText } from './chart-drawing.types';
import { measureText } from './chart-labels.utils';

const SWATCH_SHARE = 0.75;
const SWATCH_GAP = 1;
const TEXT_GAP = 4;
const NOTHING = 0;

interface PlacedSwatch {
  readonly heatStep: HeatStep;
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

export interface HeatKeyLayout {
  readonly swatches: readonly PlacedSwatch[];
  readonly texts: readonly PlacedText[];
  readonly width: number;
}

// @FollowsBlueprint utils-geometry
export function placeHeatKey(
  { top, labelSize, writeValue }: Pick<CrossingPlot, 'top' | 'labelSize' | 'writeValue'>,
  baseline: number,
): HeatKeyLayout {
  const side = Math.round(labelSize * SWATCH_SHARE);
  const lowest = writeValue(NOTHING);
  const highest = writeValue(top);
  const swatchesLeft = measureText(lowest, labelSize) + TEXT_GAP;
  const highestLeft = swatchesLeft + HEAT_STEPS.length * (side + SWATCH_GAP) + TEXT_GAP;
  return {
    swatches: HEAT_STEPS.map((heatStep, index) => ({
      heatStep,
      x: swatchesLeft + index * (side + SWATCH_GAP),
      y: baseline - side,
      side,
    })),
    texts: [
      { key: 'key lowest', text: lowest, x: 0, y: baseline, anchor: 'start', tone: 'name' },
      {
        key: 'key highest',
        text: highest,
        x: highestLeft,
        y: baseline,
        anchor: 'start',
        tone: 'name',
      },
    ],
    width: highestLeft + measureText(highest, labelSize),
  };
}
