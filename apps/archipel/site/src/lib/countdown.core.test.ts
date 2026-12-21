import { describe, expect, it } from 'vitest';
import { formatClock, secondsSince, secondsUntil } from './countdown.core';

const NOW = Date.parse('2026-12-20T10:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('secondsUntil', () => {
  it('answers null without a deadline', () => {
    expect(secondsUntil(null, NOW)).toBeNull();
  });

  it('rounds the seconds left up', () => {
    expect(secondsUntil('2026-12-20T10:00:04.200Z', NOW)).toBe(5);
  });

  it('never counts below zero once the deadline passed', () => {
    expect(secondsUntil('2026-12-20T09:59:00.000Z', NOW)).toBe(0);
  });
});

describe('formatClock', () => {
  it('answers null without seconds', () => {
    expect(formatClock(null)).toBeNull();
  });

  it('writes minutes and two-digit seconds', () => {
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(9)).toBe('0:09');
  });
});

describe('secondsSince', () => {
  it('counts the whole seconds since a moment, never below zero, and null without one', () => {
    expect(secondsSince('2026-12-20T09:59:58.700Z', NOW)).toBe(1);
    expect(secondsSince('2026-12-20T10:00:05.000Z', NOW)).toBe(0);
    expect(secondsSince(null, NOW)).toBeNull();
  });
});
