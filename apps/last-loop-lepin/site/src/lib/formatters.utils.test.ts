import { i18next } from '../i18n/i18n';
import { describe, expect, it } from 'vitest';
import {
  formatBibLabel,
  formatElevationMetres,
  formatHourMinute,
  formatKilobytes,
  formatLocaleKilometres,
  formatLoopDuration,
  formatLoopIndex,
  formatPace,
  formatPercent,
  formatEditionYear,
  formatDayMonthNumber,
  formatRaceDate,
  formatShortDay,
  formatShortMoment,
  formatRaceDays,
  countDaysUntil,
  formatCoveredKilometres,
  formatTimeOfDay,
} from './formatters.utils';

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;

// @FollowsBlueprint test-pure-unit
describe('formatHourMinute', () => {
  it('pads the hour and the minute to two digits', () => {
    const instant = new Date(2026, 5, 13, 6, 4);
    expect(formatHourMinute(instant)).toBe('06:04');
  });

  it('keeps a two digit hour as it is', () => {
    expect(formatHourMinute(new Date(2026, 5, 13, 22, 31))).toBe('22:31');
  });
});

describe('formatDayMonthNumber', () => {
  it('writes the day and the month as two digits each', () => {
    expect(formatDayMonthNumber(new Date(2027, 0, 20, 12))).toBe('20/01');
    expect(formatDayMonthNumber(new Date(2027, 10, 5, 12))).toBe('05/11');
  });
});

describe('formatRaceDays', () => {
  it('writes a race over two days of one month as the canvas does', () => {
    expect(formatRaceDays(new Date(2027, 4, 1, 10), new Date(2027, 4, 2, 10), 'fr-FR')).toBe(
      '01·02 mai 2027',
    );
  });

  it('uses the same pattern in English', () => {
    expect(formatRaceDays(new Date(2027, 4, 1, 10), new Date(2027, 4, 2, 10), 'en-GB')).toBe(
      '01·02 May 2027',
    );
  });

  it('writes a race that starts and ends on one day once', () => {
    expect(formatRaceDays(new Date(2027, 4, 1, 8), new Date(2027, 4, 1, 22), 'fr-FR')).toBe(
      '01 mai 2027',
    );
  });

  it('names both months when the race crosses into the next month', () => {
    expect(formatRaceDays(new Date(2027, 3, 30, 10), new Date(2027, 4, 1, 10), 'fr-FR')).toBe(
      '30 avril·01 mai 2027',
    );
  });

  it('names both years when the race crosses into the next year', () => {
    expect(formatRaceDays(new Date(2026, 11, 31, 10), new Date(2027, 0, 1, 10), 'fr-FR')).toBe(
      '31 décembre 2026·01 janvier 2027',
    );
  });

  it('tells two dates of the same day number in different months apart', () => {
    expect(formatRaceDays(new Date(2027, 3, 1, 10), new Date(2027, 4, 1, 10), 'fr-FR')).toBe(
      '01 avril·01 mai 2027',
    );
  });

  it('tells two dates of the same month in different years apart', () => {
    expect(formatRaceDays(new Date(2026, 4, 1, 10), new Date(2027, 4, 1, 10), 'fr-FR')).toBe(
      '01 mai 2026·01 mai 2027',
    );
  });

  it('shortens the year to two digits for the home ticket', () => {
    expect(
      formatRaceDays(new Date(2027, 4, 1, 10), new Date(2027, 4, 2, 10), 'fr-FR', '2-digit'),
    ).toBe('01·02 mai 27');
  });

  it('shortens both years when the race crosses into the next year', () => {
    expect(
      formatRaceDays(new Date(2026, 11, 31, 10), new Date(2027, 0, 1, 10), 'fr-FR', '2-digit'),
    ).toBe('31 décembre 26·01 janvier 27');
  });
});

describe('formatCoveredKilometres', () => {
  it('writes the distance covered on the loop with one decimal and a French comma', () => {
    expect(formatCoveredKilometres(6_530, 0.68, 'fr-FR')).toBe('4,4');
  });

  it('keeps the decimal for a whole number in English', () => {
    expect(formatCoveredKilometres(6_000, 0.5, 'en-GB')).toBe('3.0');
  });

  it.each([
    { language: 'fr', expected: '5,8 KM' },
    { language: 'en', expected: '5.8 KM' },
  ])('reads as the canvas focus card writes it in $language', ({ language, expected }) => {
    const translate = i18next.getFixedT(language);
    const kilometres = formatCoveredKilometres(5_800, 1, language);
    expect(translate('live.focus.distance', { kilometres })).toBe(expected);
  });
});

describe('countDaysUntil', () => {
  it('counts a part of a day as a whole day left', () => {
    expect(countDaysUntil(new Date(2027, 4, 1, 10), new Date(2027, 3, 29, 12))).toBe(2);
  });

  it('counts exactly one day as one', () => {
    expect(countDaysUntil(new Date(2027, 4, 1, 10), new Date(2027, 3, 30, 10))).toBe(1);
  });

  it('stops at zero once the race has started', () => {
    expect(countDaysUntil(new Date(2027, 4, 1, 10), new Date(2027, 4, 1, 11))).toBe(0);
  });
});

describe('formatRaceDate', () => {
  it('spells the month out in French', () => {
    expect(formatRaceDate(new Date(2026, 5, 13), 'fr-FR')).toBe('13 juin 2026');
  });

  it('spells the month out in English', () => {
    expect(formatRaceDate(new Date(2026, 5, 13), 'en-GB')).toBe('13 June 2026');
  });
});

describe('formatEditionYear', () => {
  it('reads the year of the edition race, not the year of today', () => {
    expect(formatEditionYear('2027-05-01T10:00:00Z', new Date('2026-12-12T10:00:00Z'))).toBe(
      '2027',
    );
  });

  it('falls back to the year of today while no edition is announced', () => {
    expect(formatEditionYear(null, new Date('2026-12-12T10:00:00Z'))).toBe('2026');
  });
});

describe('formatTimeOfDay', () => {
  it('formats an instant in the given locale', () => {
    expect(formatTimeOfDay(new Date(2026, 5, 13, 7, 5, 9), 'fr-FR')).toBe('07:05:09');
  });

  it('reads English on a 24 h clock', () => {
    expect(formatTimeOfDay(new Date(2026, 11, 15, 14, 46, 24), 'en')).toBe('14:46:24');
    expect(formatTimeOfDay(new Date(2026, 11, 15, 0, 5, 0), 'en')).toBe('00:05:00');
  });
});

describe('formatLoopDuration', () => {
  it('returns an em dash for a negative duration', () => {
    expect(formatLoopDuration(-1)).toBe('—');
  });

  it('formats zero as a padded pair of zeroes', () => {
    expect(formatLoopDuration(0)).toBe('00:00');
  });

  it('formats minutes and seconds', () => {
    expect(formatLoopDuration(63 * SECOND_MS)).toBe('01:03');
  });

  it('keeps counting in minutes past an hour', () => {
    expect(formatLoopDuration(61 * MINUTE_MS)).toBe('61:00');
  });
});

describe('formatPace', () => {
  it('returns an em dash when there is no duration', () => {
    expect(formatPace(null)).toBe('—');
  });

  it('returns an em dash for a zero duration', () => {
    expect(formatPace(0)).toBe('—');
  });

  it('returns an em dash for a negative duration', () => {
    expect(formatPace(-5)).toBe('—');
  });

  it('formats minutes and padded seconds', () => {
    expect(formatPace(58 * MINUTE_MS + 2 * SECOND_MS)).toBe('58\'02"');
  });
});

describe('formatLocaleKilometres', () => {
  it('renders metres as kilometres with two decimals in the reader locale', () => {
    expect(formatLocaleKilometres(6_528, 'fr')).toBe('6,53');
    expect(formatLocaleKilometres(5_800, 'en')).toBe('5.80');
  });
});

describe('formatElevationMetres', () => {
  it('rounds to the nearest metre', () => {
    expect(formatElevationMetres(249.6)).toBe('250');
  });
});

describe('formatKilobytes', () => {
  it('renders bytes as kilobytes with one decimal', () => {
    expect(formatKilobytes(2_048)).toBe('2.0');
  });
});

describe('formatPercent', () => {
  it('rounds a fraction to a whole percentage', () => {
    expect(formatPercent(0.4567)).toBe('46');
  });
});

describe('formatBibLabel', () => {
  it('returns an em dash when the runner has no bib', () => {
    expect(formatBibLabel(null)).toBe('—');
  });

  it('labels a solo bib with a hash', () => {
    expect(formatBibLabel(7)).toBe('#7');
  });

  it('labels a relay team bib with an R', () => {
    expect(formatBibLabel(1004)).toBe('R4');
  });
});

describe('formatLoopIndex', () => {
  it('pads a single digit loop index', () => {
    expect(formatLoopIndex(3)).toBe('03');
  });
});

describe('formatShortDay', () => {
  it('writes the day of a birth date in the order of the page', () => {
    expect(formatShortDay('1991-05-13', 'fr')).toBe('13/05/1991');
    expect(formatShortDay('1991-05-13', 'en-GB')).toBe('13/05/1991');
  });
});

describe('formatShortMoment', () => {
  it('writes the day and the time in the language of the page', () => {
    expect(formatShortMoment(new Date(2027, 4, 15, 6, 5), 'fr')).toBe('15/05/2027 06:05');
  });
});
