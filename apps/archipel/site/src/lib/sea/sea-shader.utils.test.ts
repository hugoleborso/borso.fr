import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { expect, it } from 'vitest';
import { NOISE_PIXELS_PER_TEXEL, NOISE_TEXELS } from './sea-noise.utils';
import { SEA_FRAGMENT_SHADER, SEA_VERTEX_SHADER } from './sea-shader.utils';

// @FollowsBlueprint test-pure-unit
it('opens both shaders with the version WebGL2 asks for on their first line', () => {
  for (const shader of [SEA_VERTEX_SHADER, SEA_FRAGMENT_SHADER])
    expect(shader).toMatch(/^#version 300 es\n/);
});

it('lies on the ground the camera of the pieces sees, and repeats with the noise', () => {
  expect(SEA_FRAGMENT_SHADER).toContain(`SEEN_DEPTH = ${SEEN_DEPTH.toFixed(5)};`);
  expect(SEA_FRAGMENT_SHADER).toContain(
    `NOISE_PERIOD = ${(NOISE_TEXELS * NOISE_PIXELS_PER_TEXEL).toFixed(1)};`,
  );
});
