import { describe, expect, it } from 'vitest';
import {
  countOtherMeetings,
  readWrittenTime,
  selectDayTodos,
  selectNextMeetingThatMatters,
} from './day-plan.core';

const NOW = Date.parse('2026-12-07T12:00:00+01:00');

function meeting(startsAt: string, isCounted: boolean) {
  return { startsAt, title: startsAt, matters: isCounted };
}

// @FollowsBlueprint test-pure-unit
describe('selectNextMeetingThatMatters', () => {
  it('answers the earliest counted meeting still to come, whatever the order of the plan', () => {
    const late = meeting('2026-12-07T18:00:00+01:00', true);
    const soon = meeting('2026-12-07T14:00:00+01:00', true);
    expect(
      selectNextMeetingThatMatters([late, meeting('2026-12-07T13:00:00+01:00', false), soon], NOW),
    ).toBe(soon);
  });

  it('skips a counted meeting that already started, and compares instants across offsets', () => {
    const past = meeting('2026-12-07T11:30:00+01:00', true);
    const sameInstantAsNow = meeting('2026-12-07T11:00:00Z', true);
    const ahead = meeting('2026-12-07T11:30:00Z', true);
    expect(selectNextMeetingThatMatters([past, sameInstantAsNow, ahead], NOW)).toBe(ahead);
  });

  it('answers null when no counted meeting is left', () => {
    expect(
      selectNextMeetingThatMatters(
        [meeting('2026-12-07T09:00:00+01:00', true), meeting('2026-12-07T15:00:00+01:00', false)],
        NOW,
      ),
    ).toBeNull();
    expect(selectNextMeetingThatMatters([], NOW)).toBeNull();
  });
});

describe('countOtherMeetings', () => {
  it('counts every meeting of the plan but the one shown', () => {
    expect(countOtherMeetings([1, 2, 3, 4])).toBe(3);
    expect(countOtherMeetings([1, 2])).toBe(1);
  });

  it('answers no count when the meeting shown is the only one', () => {
    expect(countOtherMeetings([1])).toBeNull();
    expect(countOtherMeetings([])).toBeNull();
  });
});

describe('readWrittenTime', () => {
  it('reads the hours and minutes as written, without converting the offset', () => {
    expect(readWrittenTime('2026-12-07T14:00:00+01:00')).toBe('14:00');
    expect(readWrittenTime('2026-12-07T09:05:00Z')).toBe('09:05');
  });
});

describe('selectDayTodos', () => {
  const todos = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

  it('keeps the order of the plan, skipping an id no personal todo carries', () => {
    expect(selectDayTodos(['c', 'gone', 'a'], todos)).toStrictEqual([{ id: 'c' }, { id: 'a' }]);
  });

  it('shows three todos at most', () => {
    expect(selectDayTodos(['d', 'c', 'b', 'a'], todos)).toStrictEqual([
      { id: 'd' },
      { id: 'c' },
      { id: 'b' },
    ]);
  });
});
