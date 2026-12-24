import { MEASURES } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { computeMeasure, readMeasure, roundMeasure } from './board-measures.core';

const MONTH = buildBoardData({
  facts: [
    buildFact({ points: 40 }),
    buildFact({ points: 15, day: '2027-01-06' }),
    buildFact({ points: 20, member: 'pantoufle', task: 'bedtime' }),
    buildFact({ points: 500, member: 'tondeuse' }),
  ],
});

// @FollowsBlueprint test-exhaustive-domain
describe('computeMeasure', () => {
  it('counts a group of successes in each measure', () => {
    const counted = MEASURES.map((measure) => [measure, computeMeasure(measure, MONTH)]);
    expect(Object.fromEntries(counted)).toEqual({
      points: 575,
      successes: 4,
      'goal-share': (75 * 100) / 160,
      'points-per-success': 143.75,
      members: 3,
      tasks: 2,
      'active-days': 2,
    });
  });

  it('is 0 over no success, never a hole', () => {
    const { members } = MONTH;
    for (const measure of MEASURES) expect(computeMeasure(measure, { facts: [], members })).toBe(0);
  });

  it('divides by the goal of a member who scored nothing', () => {
    const facts = [buildFact({ points: 40 })];
    expect(computeMeasure('goal-share', buildBoardData({ facts }))).toBe(25);
  });

  it('has no share of a goal nobody picked', () => {
    const members = MONTH.members.filter(({ goalPoints }) => goalPoints === null);
    expect(computeMeasure('goal-share', { ...MONTH, members })).toBeNull();
  });
});

describe('roundMeasure', () => {
  it('never says a goal is reached before it is', () => {
    expect(roundMeasure('goal-share', 99.9)).toBe(99);
    expect(roundMeasure('goal-share', 100)).toBe(100);
  });

  it('keeps one decimal of the points per success', () => {
    expect(roundMeasure('points-per-success', 143.75)).toBe(143.8);
    expect(roundMeasure('points-per-success', 143.74)).toBe(143.7);
  });
});

describe('readMeasure', () => {
  it('gives the value the screen shows, or none without a goal', () => {
    expect(readMeasure('points-per-success', MONTH)).toBe(143.8);
    expect(readMeasure('goal-share', MONTH)).toBe(46);
    expect(readMeasure('goal-share', { facts: [], members: [] })).toBeNull();
  });
});
