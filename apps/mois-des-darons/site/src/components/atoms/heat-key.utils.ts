import { HEAT_STEPS, type HeatStep } from '../../lib/heat-step.core';
import type { CrossingPlot, PlacedText } from './chart-drawing.types';
import { measureText, measureWidest } from './chart-labels.utils';

const SWATCH_SHARE = 0.75;
const SWATCH_GAP = 1;
const TEXT_GAP = 4;
const NOTHING = 0;
const UPRIGHT = { swatch: 8, gap: 3, leastLines: 2 };
const CAPITAL_SHARE = 0.75;

interface PlacedSwatch {
  readonly heatStep: HeatStep;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface HeatKeyLayout {
  readonly swatches: readonly PlacedSwatch[];
  readonly texts: readonly PlacedText[];
  readonly width: number;
}

type KeyWriting = Pick<CrossingPlot, 'top' | 'labelSize' | 'writeValue'>;

// @FollowsBlueprint utils-geometry
export function placeHeatKey(
  { top, labelSize, writeValue }: KeyWriting,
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
      width: side,
      height: side,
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

export function measureUprightHeatKey({ top, labelSize, writeValue }: KeyWriting): number {
  const widest = measureWidest([writeValue(NOTHING), writeValue(top)], labelSize);
  return UPRIGHT.swatch + UPRIGHT.gap + widest;
}

export function placeUprightHeatKey(
  { top, labelSize, writeValue }: KeyWriting,
  { x, y, height }: { readonly x: number; readonly y: number; readonly height: number },
): HeatKeyLayout | null {
  if (height < labelSize * UPRIGHT.leastLines) return null;
  const step = height / HEAT_STEPS.length;
  const bottom = y + height;
  const textLeft = x + UPRIGHT.swatch + UPRIGHT.gap;
  const text = { x: textLeft, anchor: 'start', tone: 'name' } as const;
  return {
    swatches: HEAT_STEPS.map((heatStep, index) => ({
      heatStep,
      x,
      y: bottom - step * (index + 1),
      width: UPRIGHT.swatch,
      height: step,
    })),
    texts: [
      { ...text, key: 'key lowest', text: writeValue(NOTHING), y: bottom },
      {
        ...text,
        key: 'key highest',
        text: writeValue(top),
        y: y + labelSize * CAPITAL_SHARE,
      },
    ],
    width: measureUprightHeatKey({ top, labelSize, writeValue }),
  };
}
