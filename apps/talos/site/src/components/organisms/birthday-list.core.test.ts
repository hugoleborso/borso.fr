import { describe, expect, it } from 'vitest';
import { selectBirthdayDayKey, selectBirthdayTone } from './birthday-list.core';

describe('selectBirthdayDayKey', () => {
  it('says today, tomorrow, or in how many days', () => {
    expect(selectBirthdayDayKey(0)).toBe('relations.birthday.today');
    expect(selectBirthdayDayKey(1)).toBe('relations.birthday.tomorrow');
    expect(selectBirthdayDayKey(2)).toBe('relations.birthday.in-days');
    expect(selectBirthdayDayKey(-1)).toBe('relations.birthday.today');
  });
});

describe('selectBirthdayTone', () => {
  it('stands out on the day, warns within three days, and stays quiet after', () => {
    expect(selectBirthdayTone(0)).toBe('bronze');
    expect(selectBirthdayTone(1)).toBe('warning');
    expect(selectBirthdayTone(3)).toBe('warning');
    expect(selectBirthdayTone(4)).toBe('neutral');
  });
});
