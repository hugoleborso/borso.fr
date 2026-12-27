import { mulberry32 } from '@borso/shared/random/seeded-generator';
import { blurGrid, wrapInside } from './sea-blur.utils';

export const NOISE_TEXELS = 192;
export const NOISE_PIXELS_PER_TEXEL = 5;
const SEED = 4;
const CELL_IN_PIXELS = { medium: 46, wide: 70, small: 34, fine: 17 } as const;
const CELLS_IN_PIXELS = Object.values(CELL_IN_PIXELS);
export const NOISE_CHANNELS = CELLS_IN_PIXELS.length;
const SIGMAS_PER_CELL = 0.42;
const MIDDLE = 0.5;
const SPREAD = 0.19;
const SQUARED = 2;

function averageOf(values: Float32Array): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function spreadEvenly(values: Float32Array): Float32Array {
  const average = averageOf(values);
  const variance = averageOf(values.map((value) => (value - average) ** SQUARED));
  const deviation = Math.sqrt(variance);
  return values.map((value) => MIDDLE + ((value - average) / deviation) * SPREAD);
}

// @FollowsBlueprint utils-seeded-generator
export function bakeSeaNoise(): Float32Array {
  const draw = mulberry32(SEED);
  const texels = NOISE_TEXELS * NOISE_TEXELS;
  const noises = new Float32Array(texels * NOISE_CHANNELS);
  for (const [channel, cell] of CELLS_IN_PIXELS.entries()) {
    const drawn = Float32Array.from({ length: texels }, draw);
    const grid = { columns: NOISE_TEXELS, rows: NOISE_TEXELS, values: drawn };
    const sigma = (cell * SIGMAS_PER_CELL) / NOISE_PIXELS_PER_TEXEL;
    const noise = spreadEvenly(blurGrid(grid, sigma, wrapInside).values);
    for (const [texel, value] of noise.entries()) noises[texel * NOISE_CHANNELS + channel] = value;
  }
  return noises;
}
