import { describe, expect, it } from 'vitest';
import { computeServerNow, selectTimeLeft, selectTimeLeftKey } from './countdown.core';

const CLOSES_AT = '2027-01-18T12:00:00.000Z';

// @FollowsBlueprint test-pure-unit
describe('selectTimeLeft', () => {
  it.each([
    ['2027-01-13T11:00:00.000Z', { unit: 'days', amount: 5 }],
    ['2027-01-16T12:00:00.000Z', { unit: 'days', amount: 2 }],
    ['2027-01-16T12:00:00.001Z', { unit: 'hours', amount: 47 }],
    ['2027-01-17T12:00:00.000Z', { unit: 'hours', amount: 24 }],
    ['2027-01-17T12:00:00.001Z', { unit: 'hours', amount: 23 }],
    ['2027-01-18T11:00:00.000Z', { unit: 'hours', amount: 1 }],
    ['2027-01-18T11:00:00.001Z', { unit: 'minutes', amount: 59 }],
    ['2027-01-18T11:59:59.999Z', { unit: 'minutes', amount: 1 }],
    [CLOSES_AT, { unit: 'none' }],
    ['2027-01-18T12:00:01.000Z', { unit: 'none' }],
  ])('at %s', (now, timeLeft) => {
    expect(selectTimeLeft(CLOSES_AT, new Date(now))).toEqual(timeLeft);
  });
});

describe('selectTimeLeft of a vote without a closing time', () => {
  it('counts nothing down', () => {
    expect(selectTimeLeft(null, new Date(CLOSES_AT))).toBeNull();
  });
});

describe('selectTimeLeftKey', () => {
  it('names each unit', () => {
    expect(selectTimeLeftKey({ unit: 'days', amount: 3 })).toBe('tasks.time-left.days');
    expect(selectTimeLeftKey({ unit: 'hours', amount: 3 })).toBe('tasks.time-left.hours');
    expect(selectTimeLeftKey({ unit: 'minutes', amount: 3 })).toBe('tasks.time-left.minutes');
    expect(selectTimeLeftKey({ unit: 'none' })).toBe('tasks.time-left.none');
  });
});

describe('computeServerNow', () => {
  it('moves the instant the server gave by the time spent since', () => {
    expect(computeServerNow(CLOSES_AT, 1_000, 61_000).toISOString()).toBe(
      '2027-01-18T12:01:00.000Z',
    );
  });
});
