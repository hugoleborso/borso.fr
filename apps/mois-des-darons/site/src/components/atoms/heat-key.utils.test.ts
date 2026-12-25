import { describe, expect, it } from 'vitest';
import { describeTexts } from './chart-drawing.test-utils';
import { measureText } from './chart-labels.utils';
import { measureUprightHeatKey, placeHeatKey, placeUprightHeatKey } from './heat-key.utils';

// @FollowsBlueprint test-pure-unit
describe('placeHeatKey', () => {
  it('lines up the steps between nothing and the highest value', () => {
    const { swatches, texts, width } = placeHeatKey(
      { top: 40, labelSize: 12, writeValue: (value) => `${value} %` },
      50,
    );
    const zeroWidth = measureText('0 %', 12);
    expect(swatches.map(({ heatStep }) => heatStep)).toEqual([
      'none',
      'faint',
      'light',
      'medium',
      'strong',
      'darkest',
    ]);
    expect(swatches[0]).toEqual({ heatStep: 'none', x: zeroWidth + 4, y: 41, width: 9, height: 9 });
    expect(swatches[2]?.x).toBeCloseTo(zeroWidth + 24);
    expect(describeTexts(texts)).toEqual([
      'key lowest | 0 % | 0,50 start name',
      'key highest | 40 % | 89.6,50 start name',
    ]);
    expect(width).toBeCloseTo(zeroWidth + 68 + measureText('40 %', 12));
  });
});

describe('placeUprightHeatKey', () => {
  const plot = { top: 40, labelSize: 12, writeValue: String };

  it('stacks the steps from nothing at the bottom to the highest value at the top', () => {
    const key = placeUprightHeatKey(plot, { x: 300, y: 2, height: 36 });
    expect(key?.swatches[0]).toEqual({ heatStep: 'none', x: 300, y: 32, width: 8, height: 6 });
    expect(key?.swatches.at(-1)).toMatchObject({ heatStep: 'darkest', y: 2 });
    expect(describeTexts(key?.texts ?? [])).toEqual([
      'key lowest | 0 | 311,38 start name',
      'key highest | 40 | 311,11 start name',
    ]);
    expect(key?.width).toBeCloseTo(11 + measureText('40', 12));
    expect(key?.width).toBe(measureUprightHeatKey(plot));
  });

  it('is absent where its two numbers would touch', () => {
    expect(placeUprightHeatKey(plot, { x: 0, y: 0, height: 24 })).not.toBeNull();
    expect(placeUprightHeatKey(plot, { x: 0, y: 0, height: 23 })).toBeNull();
  });
});
