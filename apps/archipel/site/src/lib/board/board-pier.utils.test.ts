import { describe, expect, it } from 'vitest';
import { layOutPiers, PLANK_PITCH, traceWholePiers } from './board-pier.utils';
import { measureSignRadius } from './board-port.utils';
import { MARK } from './board-proportions.utils';
import { SEEN_DEPTH } from './board-tilt.utils';

const PRECISION = 9;
const PORT = {
  sign: { x: 0, y: SEEN_DEPTH },
  scale: 1,
  corners: [
    { x: -1, y: 0 },
    { x: 0, y: SEEN_DEPTH * 2 },
  ],
} as const;
const { reach, underSign } = MARK.port.pier;

// @FollowsBlueprint test-pure-unit
describe('the piers of a port', () => {
  it('traces each pier whole, from the sign to its corner', () => {
    expect(traceWholePiers(PORT).map(({ points }) => points)).toEqual(
      PORT.corners.map((corner) => [PORT.sign, corner]),
    );
  });

  it('turns each pier on the ground from the sign towards its corner', () => {
    const [first, second] = layOutPiers(PORT);
    expect(first?.plane).toBe('translate(0 0.9512) scale(1 0.9272) rotate(-135)');
    expect(second?.plane).toMatch(/rotate\(90\)$/u);
  });

  it('measures a pier from its sign, wherever the sign floats', () => {
    const sign = { x: 3, y: PORT.sign.y };
    const corners = [
      { x: 2, y: 0 },
      { x: 3, y: SEEN_DEPTH * 2 },
    ] as const;
    const [near] = layOutPiers(PORT);
    const [far] = layOutPiers({ ...PORT, sign, corners });
    expect(far?.plane).toMatch(/rotate\(-135\)$/u);
    expect(far?.planks).toBe(near?.planks);
    expect(far?.start).toBeCloseTo(near?.start ?? 0, PRECISION);
  });

  it('lays whole planks from under the sign to just short of the corner', () => {
    for (const [index, length] of [Math.SQRT2, 1].entries()) {
      const run = layOutPiers(PORT)[index];
      if (run === undefined) throw new Error('no pier');
      const hidden = measureSignRadius(1) * underSign;
      expect(Number.isInteger(run.planks)).toBe(true);
      expect(run.start + run.planks * PLANK_PITCH).toBeCloseTo(length * reach, PRECISION);
      expect(run.start).toBeLessThanOrEqual(hidden);
      expect(run.start).toBeGreaterThan(hidden - PLANK_PITCH);
    }
  });

  it('lays no plank to a corner the sign covers', () => {
    const [covered] = layOutPiers({ ...PORT, corners: [PORT.sign, PORT.corners[1]] });
    expect(covered?.planks).toBe(0);
  });
});
