import { describe, expect, it } from 'vitest';
import { describeTexts } from './chart-drawing.test-utils';
import { measureText } from './chart-labels.utils';
import { placeHeatKey } from './heat-key.utils';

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
    expect(swatches[0]).toEqual({ heatStep: 'none', x: zeroWidth + 4, y: 41, side: 9 });
    expect(swatches[2]?.x).toBeCloseTo(zeroWidth + 24);
    expect(describeTexts(texts)).toEqual([
      'key lowest | 0 % | 0,50 start name',
      'key highest | 40 % | 89.6,50 start name',
    ]);
    expect(width).toBeCloseTo(zeroWidth + 68 + measureText('40 %', 12));
  });
});
