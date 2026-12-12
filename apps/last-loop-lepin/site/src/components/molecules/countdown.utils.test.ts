import { describe, expect, it } from 'vitest';
import { projectCountdownDisplay } from './countdown.utils';

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// @FollowsBlueprint test-pure-unit
describe('projectCountdownDisplay', () => {
  it('clamps a duration that has already elapsed to zero', () => {
    const display = projectCountdownDisplay(-5 * MINUTE_MS);
    expect(display.leftDigits).toEqual(['0', '0']);
    expect(display.rightDigits).toEqual(['0', '0']);
    expect(display.format).toBe('MM:SS');
  });

  it('reads minutes and seconds below the hour and minute threshold', () => {
    const display = projectCountdownDisplay(9 * MINUTE_MS + 5 * SECOND_MS);
    expect(display.leftDigits).toEqual(['0', '9']);
    expect(display.rightDigits).toEqual(['0', '5']);
    expect(display.format).toBe('MM:SS');
  });

  it('still reads minutes and seconds one second before the threshold', () => {
    const display = projectCountdownDisplay(100 * MINUTE_MS - SECOND_MS);
    expect(display.format).toBe('MM:SS');
    expect(display.leftDigits).toEqual(['9', '9']);
  });

  it('switches to hours and minutes at the threshold', () => {
    const display = projectCountdownDisplay(100 * MINUTE_MS);
    expect(display.format).toBe('HH:MM');
    expect(display.leftDigits).toEqual(['0', '1']);
    expect(display.rightDigits).toEqual(['4', '0']);
  });

  it('still reads hours and minutes one second before one hundred hours', () => {
    const display = projectCountdownDisplay(100 * HOUR_MS - SECOND_MS);
    expect(display).toEqual({
      leftDigits: ['9', '9'],
      rightDigits: ['5', '9'],
      format: 'HH:MM',
    });
  });

  it('switches to days and hours at one hundred hours', () => {
    const display = projectCountdownDisplay(100 * HOUR_MS);
    expect(display).toEqual({ leftDigits: ['0', '4'], rightDigits: ['0', '4'], format: 'DD:HH' });
  });

  it('reads three digits of days and the hours left in the day, months before the start', () => {
    const display = projectCountdownDisplay(139 * DAY_MS + 4 * HOUR_MS + 59 * MINUTE_MS);
    expect(display).toEqual({
      leftDigits: ['1', '3', '9'],
      rightDigits: ['0', '4'],
      format: 'DD:HH',
    });
  });
});
