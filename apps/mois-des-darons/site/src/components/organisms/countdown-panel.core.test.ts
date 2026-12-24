import { describe, expect, it } from 'vitest';
import { countDaysLeft, countReadyTasks } from './countdown-panel.core';

const STARTS_AT = '2026-12-31T23:00:00.000Z';

// @FollowsBlueprint test-pure-unit
describe('countDaysLeft', () => {
  it('counts the nights left in Paris', () => {
    expect(countDaysLeft('2026-12-23T10:00:00.000Z', STARTS_AT)).toBe(9);
    expect(countDaysLeft('2026-12-23T23:30:00.000Z', STARTS_AT)).toBe(8);
  });

  it('says one day until the last minute of December', () => {
    expect(countDaysLeft('2026-12-31T22:59:00.000Z', STARTS_AT)).toBe(1);
  });
});

describe('countReadyTasks', () => {
  it('counts the tasks the admins have adopted, and no other', () => {
    const tasks = ['adopted', 'voting', 'discarded', 'adopted', 'adopted'].map((kind) => ({
      status: { kind },
    }));
    expect(countReadyTasks(tasks)).toBe(3);
  });
});
