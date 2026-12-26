import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../test/board-content-utils';
import {
  canSliderAccumulate,
  canTakeCells,
  isBoardComponentAllowed,
  isColorAllowed,
} from './board-rules.core';
import type { BoardComponent, Dimension } from './board.types';

const SMALL_KINDS = [buildText(), buildNumber(), buildLight(), buildShares()];
const WIDE_KINDS = [
  buildBars(),
  buildLine(),
  buildBubbles(),
  buildCrossing(),
  buildCrossing({ kind: 'bars-3d' }),
];
const EVERY_DIMENSION: readonly Dimension[] = [
  'day',
  'weekday',
  'hour',
  'member',
  'task',
  'limit',
  'proof',
  'proposer',
];

function listAllowedDimensions(build: (dimension: Dimension) => BoardComponent): Dimension[] {
  return EVERY_DIMENSION.filter((dimension) => isBoardComponentAllowed(build(dimension)));
}

function isFilterAllowed(dimension: Dimension, ...values: string[]): boolean {
  return isBoardComponentAllowed(buildNumber({ filters: [{ dimension, values }] }));
}

// @FollowsBlueprint test-pure-unit
describe('the size of a component', () => {
  it.each(SMALL_KINDS)('lets a $kind take 1, 2 or 4 cells', (component) => {
    for (const cells of [1, 2, 4] as const) {
      expect(isBoardComponentAllowed({ ...component, cells })).toBe(true);
    }
  });

  it.each(WIDE_KINDS)('lets a $kind take 2 or 4 cells, never one', (component) => {
    expect(isBoardComponentAllowed({ ...component, cells: 1 })).toBe(false);
    expect(isBoardComponentAllowed({ ...component, cells: 2 })).toBe(true);
    expect(isBoardComponentAllowed({ ...component, cells: 4 })).toBe(true);
  });
});

describe('the axes of a component', () => {
  it('accumulates bars along time only', () => {
    expect(listAllowedDimensions((axis) => buildBars({ x: axis, isCumulative: true }))).toEqual([
      'day',
      'weekday',
      'hour',
    ]);
    expect(listAllowedDimensions((axis) => buildBars({ x: axis }))).toEqual(EVERY_DIMENSION);
  });

  it('colours bars only for the measures that add up', () => {
    const colored = { x: 'day', color: 'member' } as const;
    expect(isBoardComponentAllowed(buildBars({ ...colored, y: 'points' }))).toBe(true);
    expect(isBoardComponentAllowed(buildBars({ ...colored, y: 'successes' }))).toBe(true);
    expect(isBoardComponentAllowed(buildBars({ ...colored, y: 'members' }))).toBe(false);
    expect(isBoardComponentAllowed(buildBars({ y: 'members' }))).toBe(true);
  });

  it('never colours by a day, an hour or the dimension in X', () => {
    const colors = ['member', 'task', 'limit', 'proof', 'proposer'];
    expect(listAllowedDimensions((color) => buildLine({ x: 'weekday', color }))).toEqual(colors);
    expect(listAllowedDimensions((color) => buildBars({ x: 'weekday', color }))).toEqual(colors);
    expect(listAllowedDimensions((color) => buildLine({ x: 'day', color }))).toEqual([
      'weekday',
      ...colors,
    ]);
    expect(isBoardComponentAllowed(buildLine({ color: null, y: 'members' }))).toBe(true);
  });

  it.each(['heat', 'bars-3d'] as const)('crosses two different dimensions in a %s', (kind) => {
    expect(isBoardComponentAllowed(buildCrossing({ kind, x: 'member', y: 'task' }))).toBe(true);
    expect(isBoardComponentAllowed(buildCrossing({ kind, x: 'member', y: 'member' }))).toBe(false);
  });
});

describe('the slider of a component', () => {
  it('shows everything up to a point on a day or an hour only', () => {
    expect(
      listAllowedDimensions((dimension) => buildNumber({ slider: { dimension, mode: 'until' } })),
    ).toEqual(['day', 'hour']);
  });

  it('shows one point alone on any dimension', () => {
    expect(
      listAllowedDimensions((dimension) => buildNumber({ slider: { dimension, mode: 'only' } })),
    ).toEqual(EVERY_DIMENSION);
  });
});

describe('the filters of a component', () => {
  it('keeps the days of January, the hours of a day and the days of a week', () => {
    expect(isFilterAllowed('day', '2027-01-01', '2027-01-31')).toBe(true);
    expect(isFilterAllowed('day', '2026-12-31')).toBe(false);
    expect(isFilterAllowed('day', '2027-02-01')).toBe(false);
    expect(isFilterAllowed('hour', '0', '23')).toBe(true);
    expect(isFilterAllowed('hour', '24')).toBe(false);
    expect(isFilterAllowed('weekday', '1', '7')).toBe(true);
    expect(isFilterAllowed('weekday', '0')).toBe(false);
    expect(isFilterAllowed('weekday', '8')).toBe(false);
  });

  it('keeps the four limits, and a success with or without a photo', () => {
    expect(isFilterAllowed('limit', 'once', 'daily', 'weekly', 'unlimited')).toBe(true);
    expect(isFilterAllowed('limit', 'monthly')).toBe(false);
    expect(isFilterAllowed('proof', 'with', 'without')).toBe(true);
    expect(isFilterAllowed('proof', 'with', 'maybe')).toBe(false);
  });

  it.each(['member', 'task', 'proposer'] as const)('keeps any identifier of a %s', (dimension) => {
    expect(isFilterAllowed(dimension, 'Xk3bQ', '0b6f3c1e')).toBe(true);
  });

  it('names each value once, and each dimension once', () => {
    expect(isFilterAllowed('member', 'a', 'a')).toBe(false);
    const byMember = { dimension: 'member', values: ['a'] } as const;
    const byTask = { dimension: 'task', values: ['a'] } as const;
    expect(isBoardComponentAllowed(buildNumber({ filters: [byMember, byTask] }))).toBe(true);
    expect(isBoardComponentAllowed(buildNumber({ filters: [byMember, byMember] }))).toBe(false);
  });

  it('refuses the component when one filter among others is wrong', () => {
    const filters = [
      { dimension: 'member', values: ['a'] },
      { dimension: 'hour', values: ['24'] },
    ] as const;
    expect(isBoardComponentAllowed(buildNumber({ filters }))).toBe(false);
  });
});

describe('the rules a composer asks before it offers a choice', () => {
  it('knows the sizes of a kind', () => {
    expect([canTakeCells('bars', 1), canTakeCells('bars', 2)]).toEqual([false, true]);
    expect(canTakeCells('text', 1)).toBe(true);
  });

  it('accumulates a slider along the days and the hours only', () => {
    expect(EVERY_DIMENSION.filter(canSliderAccumulate)).toEqual(['day', 'hour']);
  });

  it('colours by anything but the axis, the days and the hours', () => {
    expect(EVERY_DIMENSION.filter((color) => isColorAllowed(color, 'task'))).toEqual([
      'weekday',
      'member',
      'limit',
      'proof',
      'proposer',
    ]);
    expect(isColorAllowed(null, 'task')).toBe(true);
  });
});
