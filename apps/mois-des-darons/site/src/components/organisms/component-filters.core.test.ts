import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { describe, expect, it } from 'vitest';
import { buildBoardData } from '../../../../test/board-data-utils';
import {
  clearFilter,
  countKeptValues,
  listFilterChoices,
  selectFilterLayout,
  selectFirstFilteredDimension,
  toggleFilterValue,
  writeFilterLabel,
} from './component-filters.core';

const DATA = buildBoardData();
const BY_TASK = { dimension: 'task', values: ['garage'] } as const;
const BY_MEMBER = { dimension: 'member', values: ['moustache', 'pantoufle'] } as const;
const SLICE = { filters: [BY_TASK, BY_MEMBER] };
const writeNames = (_dimension: string, value: string) => [`long ${value}`, `court ${value}`];

const listDisabled = (kept: readonly string[]) =>
  listFilterChoices(
    { filters: [{ dimension: 'member', values: kept }] },
    'member',
    DATA,
    writeNames,
  ).map(({ isDisabled }) => isDisabled);

// @FollowsBlueprint test-pure-unit
describe('listFilterChoices', () => {
  it('offers the members by name, and says which are kept', () => {
    const choices = listFilterChoices(SLICE, 'member', DATA, writeNames);
    expect(choices.map(({ value, isKept }) => [value, isKept])).toEqual([
      ['moustache', true],
      ['pantoufle', true],
      ['tondeuse', false],
    ]);
    expect(choices[0]).toMatchObject({
      name: 'long moustache',
      shownName: 'long moustache',
      isDisabled: false,
    });
  });

  it('offers the whole month and the whole day, by their short names', () => {
    const days = listFilterChoices(SLICE, 'day', DATA, writeNames);
    expect(days).toHaveLength(31);
    expect(days[0]?.name).toMatch(/^long /u);
    expect(days[0]?.shownName).toMatch(/^court /u);
    expect(listFilterChoices(SLICE, 'hour', DATA, writeNames)).toHaveLength(24);
  });

  it('shows the only name there is, or none', () => {
    const [onlyLong] = listFilterChoices(SLICE, 'hour', DATA, () => ['minuit']);
    expect(onlyLong?.shownName).toBe('minuit');
    const [unnamed] = listFilterChoices(SLICE, 'hour', DATA, () => []);
    expect(unnamed?.shownName).toBe('');
  });

  it('takes no more values than a filter holds, and still lets one go', () => {
    const values = Array.from({ length: INPUT_BOUNDS.filterValues.maximum - 1 }, (_, one) =>
      String(one),
    );
    expect(listDisabled([...values, 'moustache'])).toEqual([false, true, true]);
    expect(listDisabled(values)).toEqual([false, false, false]);
  });
});

describe('selectFilterLayout', () => {
  it('sets days and hours as numbers', () => {
    expect((['day', 'hour', 'weekday', 'member'] as const).map(selectFilterLayout)).toEqual([
      'numbers',
      'numbers',
      'names',
      'names',
    ]);
  });
});

describe('the filters of a component', () => {
  it('count what they keep, and open on the first', () => {
    expect(countKeptValues(SLICE, 'member')).toBe(2);
    expect(countKeptValues(SLICE, 'day')).toBe(0);
    expect(selectFirstFilteredDimension(SLICE)).toBe('task');
    expect(selectFirstFilteredDimension({ filters: [] })).toBe('member');
    expect([writeFilterLabel('Daron', 2), writeFilterLabel('Daron', 0)]).toEqual([
      'Daron (2)',
      'Daron',
    ]);
  });

  it('keep one more value, let one go, and leave with the last', () => {
    expect(toggleFilterValue(SLICE, 'member', 'tondeuse')).toEqual({
      filters: [BY_TASK, { dimension: 'member', values: ['moustache', 'pantoufle', 'tondeuse'] }],
    });
    expect(toggleFilterValue(SLICE, 'member', 'moustache')).toEqual({
      filters: [BY_TASK, { dimension: 'member', values: ['pantoufle'] }],
    });
    expect(toggleFilterValue(SLICE, 'task', 'garage')).toEqual({ filters: [BY_MEMBER] });
    expect(toggleFilterValue(SLICE, 'day', '2027-01-05')).toEqual({
      filters: [BY_TASK, BY_MEMBER, { dimension: 'day', values: ['2027-01-05'] }],
    });
    expect(clearFilter(SLICE, 'member')).toEqual({ filters: [BY_TASK] });
  });
});
