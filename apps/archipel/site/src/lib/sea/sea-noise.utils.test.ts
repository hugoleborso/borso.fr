import { describe, expect, it } from 'vitest';
import { bakeSeaNoise, NOISE_CHANNELS, NOISE_TEXELS } from './sea-noise.utils';

function bakeChannels(): Float32Array[] {
  const noises = bakeSeaNoise();
  return Array.from({ length: NOISE_CHANNELS }, (_, channel) =>
    noises.filter((_value, index) => index % NOISE_CHANNELS === channel),
  );
}

function averageOf(values: Float32Array): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function measureStep(values: Float32Array): number {
  return averageOf(
    values.map((value, index) =>
      Math.abs(value - Number(values[(index + NOISE_TEXELS) % values.length])),
    ),
  );
}

// @FollowsBlueprint test-pure-unit
describe('bakeSeaNoise', () => {
  it('fills a square of four noises, each a different one', () => {
    expect(bakeSeaNoise()).toHaveLength(NOISE_TEXELS * NOISE_TEXELS * 4);
    expect(new Set(bakeChannels().map((channel) => channel[0])).size).toBe(4);
  });

  it('spreads every noise around one half, whatever the size of its cells', () => {
    for (const channel of bakeChannels()) {
      const average = averageOf(channel);
      const deviation = Math.sqrt(averageOf(channel.map((value) => (value - average) ** 2)));
      expect(average).toBeCloseTo(0.5, 3);
      expect(deviation).toBeCloseTo(0.19, 3);
    }
  });

  it('gives each noise its own size, the second the widest and the last the finest', () => {
    const [wide = 0, widest = 0, middle = 0, fine = 0] = bakeChannels().map(measureStep);
    expect(widest).toBeLessThan(wide);
    expect(wide).toBeLessThan(middle);
    expect(middle).toBeLessThan(fine);
    expect(fine).toBeLessThan(0.15);
  });

  it('is the same sea on every phone', () => {
    const [medium, wide, small, fine] = bakeSeaNoise();
    expect([medium, wide, small, fine].map((noise) => noise?.toFixed(3))).toEqual([
      '0.805',
      '0.651',
      '0.392',
      '0.555',
    ]);
  });
});
