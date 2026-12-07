import { describe, expect, it } from 'vitest';
import {
  describeColumnHours,
  describeMeetingHours,
  selectBarFillRatio,
  selectLoadLabelKey,
  selectVerdictLabelKey,
} from './week-load.core';

const FRENCH = 'fr-FR';

// @FollowsBlueprint test-pure-unit
describe('selectBarFillRatio', () => {
  it('fills the bar by the meeting hours over eight, full at eight or more', () => {
    expect(selectBarFillRatio(0)).toBe(0);
    expect(selectBarFillRatio(4)).toBe(0.5);
    expect(selectBarFillRatio(8)).toBe(1);
    expect(selectBarFillRatio(12)).toBe(1);
  });
});

describe('selectVerdictLabelKey', () => {
  it('names each verdict', () => {
    expect(selectVerdictLabelKey('light')).toBe('week.verdict.light');
    expect(selectVerdictLabelKey('normal')).toBe('week.verdict.normal');
    expect(selectVerdictLabelKey('busy')).toBe('week.verdict.busy');
  });
});

describe('selectLoadLabelKey', () => {
  it('names each load in words, so the colour is not alone', () => {
    expect(selectLoadLabelKey('green')).toBe('week.load.green');
    expect(selectLoadLabelKey('orange')).toBe('week.load.orange');
    expect(selectLoadLabelKey('red')).toBe('week.load.red');
    expect(selectLoadLabelKey(null)).toBe('week.load.unknown');
  });
});

describe('describeMeetingHours', () => {
  it('writes the hours with a decimal comma, and no meeting for zero', () => {
    expect(describeMeetingHours(5.5, FRENCH)).toStrictEqual({
      key: 'week.day.meeting-hours',
      hours: '5,5',
    });
    expect(describeMeetingHours(0, FRENCH)).toStrictEqual({
      key: 'week.day.no-meeting',
      hours: '0',
    });
  });
});

describe('describeColumnHours', () => {
  it('writes the hours of a column, a dash for zero', () => {
    expect(describeColumnHours(7.25, FRENCH)).toStrictEqual({
      key: 'week.column.hours',
      hours: '7,3',
    });
    expect(describeColumnHours(0, FRENCH)).toStrictEqual({
      key: 'week.column.no-hours',
      hours: '0',
    });
  });
});
