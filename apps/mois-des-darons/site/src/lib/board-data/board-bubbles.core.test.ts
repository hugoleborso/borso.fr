import { describe, expect, it } from 'vitest';
import { buildBubbles } from '../../../../test/board-content-utils';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { composeBubblesFrame, readBubbles } from './board-bubbles.core';

const MONTH = buildBoardData({
  days: ['2027-01-01', '2027-01-02'],
  facts: [
    buildFact({ points: 10, day: '2027-01-01' }),
    buildFact({ points: 5, day: '2027-01-02' }),
    buildFact({ points: 30, day: '2027-01-02', member: 'tondeuse' }),
  ],
});
const UNTIL_A_DAY = { dimension: 'day', mode: 'until' } as const;

// @FollowsBlueprint test-pure-unit
describe('composeBubblesFrame', () => {
  it('keeps the values with a success, and the highest of each measure', () => {
    expect(composeBubblesFrame(buildBubbles(), MONTH)).toEqual({
      values: ['moustache', 'tondeuse'],
      top: { x: 2, y: 30, size: 2 },
    });
  });

  it('keeps the scale of the highest position of the slider', () => {
    const slider = { dimension: 'day', mode: 'only' } as const;
    expect(composeBubblesFrame(buildBubbles({ slider }), MONTH).top).toEqual({
      x: 1,
      y: 30,
      size: 1,
    });
  });

  it.each(['x', 'y', 'size'] as const)(
    'leaves out who has no goal when %s is a share of it',
    (axis) => {
      const { values } = composeBubblesFrame(buildBubbles({ [axis]: 'goal-share' }), MONTH);
      expect(values).toEqual(['moustache']);
    },
  );

  it('keeps nobody the filters leave out, and has a scale of 0 over nothing', () => {
    const filters = [{ dimension: 'day', values: ['2027-01-01'] }] as const;
    expect(composeBubblesFrame(buildBubbles({ filters }), MONTH).values).toEqual(['moustache']);
    expect(composeBubblesFrame(buildBubbles(), buildBoardData())).toEqual({
      values: [],
      top: { x: 0, y: 0, size: 0 },
    });
  });
});

describe('readBubbles', () => {
  it('reads each measure of a value, rounded as it is shown', () => {
    const component = buildBubbles({ x: 'points-per-success', y: 'goal-share', size: 'points' });
    const thirds = buildBoardData({
      members: [{ id: 'moustache', pseudo: 'Moustache', goalPoints: 60 }],
      facts: [10, 10, 5].map((points) => buildFact({ points })),
    });
    const frame = composeBubblesFrame(component, thirds);
    expect(readBubbles(component, frame, thirds, 0)).toEqual([
      { value: 'moustache', x: 8.3, y: 41, size: 25 },
    ]);
    const swapped = buildBubbles({ size: 'points-per-success' });
    expect(readBubbles(swapped, frame, thirds, 0)[0]?.size).toBe(8.3);
  });

  it('has no bubble for a value the slider has not reached', () => {
    const component = buildBubbles({ slider: UNTIL_A_DAY });
    const frame = composeBubblesFrame(component, MONTH);
    expect(readBubbles(component, frame, MONTH, 0)).toEqual([
      { value: 'moustache', x: 1, y: 10, size: 1 },
    ]);
    expect(readBubbles(component, frame, MONTH, 1)).toHaveLength(2);
  });
});
