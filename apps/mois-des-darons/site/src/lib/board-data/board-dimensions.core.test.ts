import type { Dimension } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import { buildBoardData, buildFact } from '../../../../test/board-data-utils';
import { listDimensionValues, listKeptValues, selectFactGroup } from './board-dimensions.core';

const MONTH = buildBoardData({
  facts: [
    buildFact({ points: 40, hour: '9' }),
    buildFact({ points: 15, hour: '7', task: 'bedtime' }),
    buildFact({ points: 20, hour: '10', member: 'pantoufle', task: 'bedtime' }),
  ],
});
const ONLY_PANTOUFLE = { dimension: 'member', values: ['pantoufle'] } as const;
const ONLY_BEDTIMES = { dimension: 'task', values: ['bedtime'] } as const;
const MEMBERS = ['moustache', 'pantoufle', 'tondeuse'];

// @FollowsBlueprint test-pure-unit
describe('selectFactGroup', () => {
  it('keeps every success and every member without a filter', () => {
    expect(selectFactGroup(MONTH, [])).toEqual({ facts: MONTH.facts, members: MONTH.members });
  });

  it('keeps what each filter keeps', () => {
    const { facts, members } = selectFactGroup(MONTH, [ONLY_PANTOUFLE, ONLY_BEDTIMES]);
    expect(facts.map(({ points }) => points)).toEqual([20]);
    expect(members.map(({ pseudo }) => pseudo)).toEqual(['Pantoufle']);
  });

  it('keeps any of the values of one filter', () => {
    const filter = { dimension: 'member', values: ['pantoufle', 'moustache'] } as const;
    expect(selectFactGroup(MONTH, [filter]).facts).toHaveLength(3);
  });
});

// @FollowsBlueprint test-exhaustive-domain
describe('listDimensionValues', () => {
  it.each<[Dimension, readonly string[]]>([
    ['day', ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']],
    ['weekday', ['1', '2', '3', '4', '5', '6', '7']],
    ['hour', ['7', '8', '9', '10']],
    ['member', MEMBERS],
    ['task', ['garage', 'bedtime']],
    ['limit', ['once', 'daily', 'weekly', 'unlimited']],
    ['proof', ['with', 'without']],
    ['proposer', MEMBERS],
  ])('lists every value of %s, reached or not', (dimension, values) => {
    expect(listDimensionValues(dimension, MONTH)).toEqual(values);
  });

  it('has no hour before the first success', () => {
    expect(listDimensionValues('hour', buildBoardData())).toEqual([]);
  });
});

describe('listKeptValues', () => {
  it('keeps the values of the filter on that dimension alone, in the order of the axis', () => {
    const filters = [{ dimension: 'hour', values: ['10', '7'] } as const, ONLY_PANTOUFLE];
    expect(listKeptValues('hour', MONTH, filters)).toEqual(['7', '10']);
    expect(listKeptValues('task', MONTH, filters)).toEqual(['garage', 'bedtime']);
  });
});
