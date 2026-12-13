import { describe, expect, it } from 'vitest';
import {
  deriveTrackShares,
  describeDuration,
  joinPresentParts,
  selectDayTone,
  selectEveningTag,
  selectLoadLabelKey,
  selectLoadRingClass,
  selectVerdictLabelKey,
} from './week-load.core';

// @FollowsBlueprint test-pure-unit
describe('deriveTrackShares', () => {
  it('fills the track by the meeting hours over eight, full at eight or more', () => {
    expect(deriveTrackShares(0, 0)).toStrictEqual({ filled: 0, pending: 0 });
    expect(deriveTrackShares(4, 0)).toStrictEqual({ filled: 0.5, pending: 0 });
    expect(deriveTrackShares(8, 0)).toStrictEqual({ filled: 1, pending: 0 });
    expect(deriveTrackShares(12, 0)).toStrictEqual({ filled: 1, pending: 0 });
  });

  it('adds the hours to confirm over eight after the meetings, cut where the track ends', () => {
    expect(deriveTrackShares(4, 2)).toStrictEqual({ filled: 0.5, pending: 0.25 });
    expect(deriveTrackShares(0, 10)).toStrictEqual({ filled: 0, pending: 1 });
    expect(deriveTrackShares(7, 2)).toStrictEqual({ filled: 0.875, pending: 0.125 });
    expect(deriveTrackShares(9, 1)).toStrictEqual({ filled: 1, pending: 0 });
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

describe('selectLoadRingClass', () => {
  it('outlines the station in the colour of the load, neutral when unknown', () => {
    expect(selectLoadRingClass('green')).toBe('border-weather-green');
    expect(selectLoadRingClass('orange')).toBe('border-weather-orange');
    expect(selectLoadRingClass('red')).toBe('border-weather-red');
    expect(selectLoadRingClass(null)).toBe('border-line-strong');
  });
});

describe('selectDayTone', () => {
  it('draws today in the tone of now and the other days ahead', () => {
    expect(selectDayTone('2026-12-13', '2026-12-13')).toBe('now');
    expect(selectDayTone('2026-12-14', '2026-12-13')).toBe('ahead');
  });
});

describe('selectEveningTag', () => {
  it('tags an evening with its kind, and nothing without a kind or an evening', () => {
    expect(selectEveningTag('Cadeaux', 'block')).toStrictEqual({
      labelKey: 'today.week.evening-kind.block',
      tone: 'dashed',
    });
    expect(selectEveningTag('Pot de départ', 'meeting')).toStrictEqual({
      labelKey: 'today.week.evening-kind.meeting',
      tone: 'strong',
    });
    expect(selectEveningTag('Concert', null)).toBeNull();
    expect(selectEveningTag(null, 'block')).toBeNull();
  });
});

describe('describeDuration', () => {
  it('writes hours and minutes, the minutes on two digits', () => {
    expect(describeDuration(5.5)).toStrictEqual({
      key: 'today.week.duration.hours-and-minutes',
      values: { hours: '5', minutes: '30' },
    });
    expect(describeDuration(7.75)).toStrictEqual({
      key: 'today.week.duration.hours-and-minutes',
      values: { hours: '7', minutes: '45' },
    });
    expect(describeDuration(1.1)).toStrictEqual({
      key: 'today.week.duration.hours-and-minutes',
      values: { hours: '1', minutes: '06' },
    });
  });

  it('writes whole hours alone, rounding to the minute', () => {
    expect(describeDuration(8)).toStrictEqual({
      key: 'today.week.duration.whole-hours',
      values: { hours: '8', minutes: '00' },
    });
    expect(describeDuration(1.9999)).toStrictEqual({
      key: 'today.week.duration.whole-hours',
      values: { hours: '2', minutes: '00' },
    });
  });

  it('answers no duration at zero or below', () => {
    expect(describeDuration(0)).toBeNull();
    expect(describeDuration(-1)).toBeNull();
  });

  it('answers no duration when the hours round to zero minutes', () => {
    expect(describeDuration(0.005)).toBeNull();
    expect(describeDuration(0.01)).toStrictEqual({
      key: 'today.week.duration.hours-and-minutes',
      values: { hours: '0', minutes: '01' },
    });
  });
});

describe('joinPresentParts', () => {
  it('joins the parts that are present with the separator', () => {
    expect(joinPresentParts(['Repose-toi.', null, '1 échéance'], ' · ')).toBe(
      'Repose-toi. · 1 échéance',
    );
    expect(joinPresentParts([null, null], ' · ')).toBe('');
  });
});
