import { describe, expect, it } from 'vitest';
import { buildLabelMeter, type TextMeter } from './label-measure.adapter';

// @FollowsBlueprint test-pure-unit
describe('buildLabelMeter', () => {
  it('measures each part of a label in its own font', () => {
    const fonts: string[] = [];
    const meter: TextMeter = {
      font: '',
      measureText(text) {
        fonts.push(meter.font);
        return { width: text.length };
      },
    };
    const measureText = buildLabelMeter(meter);
    expect(measureText('Alice', 'title')).toBe(5);
    expect(measureText('ami·e · 2019', 'role')).toBe(12);
    expect(fonts).toEqual([
      expect.stringMatching(/^600 11px /),
      expect.stringMatching(/^400 9.5px /),
    ]);
  });

  it('counts the letters where no canvas can measure', () => {
    const measureText = buildLabelMeter(null);
    expect(measureText('Alice', 'title')).toBeCloseTo(33);
    expect(measureText('Alice', 'role')).toBeCloseTo(28.5);
  });
});
