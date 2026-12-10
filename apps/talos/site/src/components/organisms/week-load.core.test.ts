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
    expect(selectVerdictLabelKey('light')).toBe('today.week.verdict.light');
    expect(selectVerdictLabelKey('normal')).toBe('today.week.verdict.normal');
    expect(selectVerdictLabelKey('busy')).toBe('today.week.verdict.busy');
  });
});

describe('selectLoadLabelKey', () => {
  it('names each load in words, so the colour is not alone', () => {
    expect(selectLoadLabelKey('green')).toBe('today.week.load.green');
    expect(selectLoadLabelKey('orange')).toBe('today.week.load.orange');
    expect(selectLoadLabelKey('red')).toBe('today.week.load.red');
    expect(selectLoadLabelKey(null)).toBe('today.week.load.unknown');
  });
});

describe('describeMeetingHours', () => {
  it('writes the hours with a decimal comma, and no meeting for zero', () => {
    expect(describeMeetingHours(5.5, FRENCH)).toStrictEqual({
      key: 'today.week.day.meeting-hours',
      hours: '5,5',
    });
    expect(describeMeetingHours(0, FRENCH)).toStrictEqual({
      key: 'today.week.day.no-meeting',
      hours: '0',
    });
  });
});

describe('describeColumnHours', () => {
  it('writes the hours of a column, a dash for zero', () => {
    expect(describeColumnHours(7.25, FRENCH)).toStrictEqual({
      key: 'today.week.column.hours',
      hours: '7,3',
    });
    expect(describeColumnHours(0, FRENCH)).toStrictEqual({
      key: 'today.week.column.no-hours',
      hours: '0',
    });
  });
});
