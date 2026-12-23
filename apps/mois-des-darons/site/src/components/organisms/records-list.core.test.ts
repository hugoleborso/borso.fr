import { describe, expect, it } from 'vitest';
import { formatRecordValue, selectRecordLabelKey } from './records-list.core';

// @FollowsBlueprint test-pure-unit
describe('formatRecordValue', () => {
  it('says how many times a task was done', () => {
    expect(formatRecordValue({ kind: 'most-done-task', value: 9 })).toBe('×9');
    expect(formatRecordValue({ kind: 'rarest-task', value: 1 })).toBe('×1');
  });

  it('rounds a ratio to one decimal, written in French', () => {
    expect(formatRecordValue({ kind: 'best-ratio-task', value: 13.333 })).toBe('13,3');
  });

  it.each(['longest-streak', 'most-varied-member', 'biggest-day'] as const)(
    'gives the bare number of %s',
    (kind) => {
      expect(formatRecordValue({ kind, value: 8 })).toBe('8');
    },
  );
});

describe('selectRecordLabelKey', () => {
  it.each([
    ['most-done-task', 'standings.record.most-done-task'],
    ['rarest-task', 'standings.record.rarest-task'],
    ['best-ratio-task', 'standings.record.best-ratio-task'],
    ['longest-streak', 'standings.record.longest-streak'],
    ['most-varied-member', 'standings.record.most-varied-member'],
    ['biggest-day', 'standings.record.biggest-day'],
  ] as const)('names %s', (kind, key) => {
    expect(selectRecordLabelKey(kind)).toBe(key);
  });
});
