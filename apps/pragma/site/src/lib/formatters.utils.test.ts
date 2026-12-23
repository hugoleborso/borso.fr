import { describe, expect, it } from 'vitest';
import {
  formatCapacity,
  formatClockTime,
  formatDueDate,
  formatTimeAgo,
  formatSeasonDate,
  formatSessionDate,
  formatSessionDateTime,
  isDueDatePast,
} from './formatters.utils';

// @FollowsBlueprint test-pure-unit
describe('formatters.utils', () => {
  describe('formatSessionDate', () => {
    it('formats an ISO string in english', () => {
      const formatted = formatSessionDate('2025-09-13T18:30:00Z', 'en-GB');
      expect(formatted).toMatch(/Sat/);
      expect(formatted).toMatch(/2025/);
    });

    it('formats an ISO string in french', () => {
      const formatted = formatSessionDate('2025-09-13T18:30:00Z', 'fr-FR');
      expect(formatted).toMatch(/2025/);
    });

    it('returns the input untouched when the ISO string is malformed', () => {
      expect(formatSessionDate('not-a-date', 'en-GB')).toBe('not-a-date');
    });
  });

  describe('formatSeasonDate', () => {
    const IN_DECEMBER = new Date('2026-12-23T12:00:00Z').getTime();

    it('leaves the year out for a date of the season under way, from September to August', () => {
      expect(formatSeasonDate('2026-12-30T12:00:00Z', IN_DECEMBER, 'fr')).toBe('mer. 30 déc.');
      expect(formatSeasonDate('2027-08-30T12:00:00Z', IN_DECEMBER, 'fr')).toBe('lun. 30 août');
      expect(formatSeasonDate('2026-09-02T12:00:00Z', IN_DECEMBER, 'fr')).toBe('mer. 2 sept.');
    });

    it('keeps the year for a date of another season', () => {
      expect(formatSeasonDate('2027-09-02T12:00:00Z', IN_DECEMBER, 'fr')).toContain('2027');
      expect(formatSeasonDate('2026-08-30T12:00:00Z', IN_DECEMBER, 'fr')).toContain('2026');
    });

    it('returns the input untouched when the ISO string is malformed', () => {
      expect(formatSeasonDate('not-a-date', IN_DECEMBER, 'fr')).toBe('not-a-date');
    });
  });

  describe('formatCapacity', () => {
    it('returns an em-dash on null', () => {
      expect(formatCapacity(null)).toBe('—');
    });

    it('returns an em-dash on undefined', () => {
      expect(formatCapacity(undefined)).toBe('—');
    });

    it('returns an em-dash on negative values', () => {
      expect(formatCapacity(-1)).toBe('—');
    });

    it('returns the digits on small numbers', () => {
      expect(formatCapacity(0)).toBe('0');
      expect(formatCapacity(120)).toBe('120');
    });

    it('groups thousands with a thin space', () => {
      expect(formatCapacity(1_000)).toBe('1 000');
      expect(formatCapacity(1_200)).toBe('1 200');
      expect(formatCapacity(1_200_000)).toBe('1 200 000');
    });
  });
});

describe('formatDueDate', () => {
  it('prints a day and a month, and nothing at all without a date', () => {
    expect(formatDueDate('2026-05-01T12:00:00.000Z', 'en-GB')).toBe('1 May');
    expect(formatDueDate(null, 'en-GB')).toBeNull();
  });

  it('gives back what it was handed when that is not a date', () => {
    expect(formatDueDate('next tuesday', 'en-GB')).toBe('next tuesday');
  });
});

describe('isDueDatePast', () => {
  const NOW = new Date('2026-05-10T00:00:00.000Z').getTime();

  it('is true only for a date already gone', () => {
    expect(isDueDatePast('2026-05-01T12:00:00.000Z', NOW)).toBe(true);
    expect(isDueDatePast('2026-06-01T12:00:00.000Z', NOW)).toBe(false);
  });

  it('is not past on the very moment it is due', () => {
    expect(isDueDatePast('2026-05-10T00:00:00.000Z', NOW)).toBe(false);
  });

  it('is false for a task with no date, and for text that is not one', () => {
    expect(isDueDatePast(null, NOW)).toBe(false);
    expect(isDueDatePast('soon', NOW)).toBe(false);
  });
});

describe('formatSessionDateTime', () => {
  it('reads the day and the hour on the band clock in Paris, whatever the reader zone', () => {
    expect(formatSessionDateTime('2026-11-12T19:00:00.000Z', 'fr')).toBe(
      'jeu. 12 nov. 2026 · 20:00',
    );
  });

  it('keeps a 24-hour clock in english, as the free slots do', () => {
    expect(formatSessionDateTime('2026-11-12T19:00:00.000Z', 'en-GB')).toBe(
      'Thu, 12 Nov 2026 · 20:00',
    );
    expect(formatSessionDateTime('2026-11-12T19:00:00.000Z', 'en')).toBe(
      'Thu, Nov 12, 2026 · 20:00',
    );
  });

  it('names the Paris day when the hour crosses midnight there', () => {
    expect(formatSessionDateTime('2026-11-12T23:30:00.000Z', 'en-GB')).toBe(
      'Fri, 13 Nov 2026 · 00:30',
    );
  });

  it('hands back what it was given when the text is not a date', () => {
    expect(formatSessionDateTime('not a date', 'en-GB')).toBe('not a date');
  });
});

describe('formatClockTime', () => {
  it('reads the wall clock a round was opened at, in the reader locale', () => {
    const label = formatClockTime('2026-08-31T20:45:00.000Z', 'en-GB');
    expect(label).toMatch(/\d{2}:\d{2}/);
  });

  it('hands back what it was given when the text is not a date', () => {
    expect(formatClockTime('not a date', 'en-GB')).toBe('not a date');
  });
});

describe('formatTimeAgo', () => {
  const NOW = Date.parse('2026-10-27T12:00:00.000Z');

  it('names the largest whole unit elapsed', () => {
    expect(formatTimeAgo('2026-10-27T11:58:00.000Z', NOW, 'en')).toBe('2 minutes ago');
    expect(formatTimeAgo('2026-10-27T09:00:00.000Z', NOW, 'en')).toBe('3 hours ago');
    expect(formatTimeAgo('2026-10-22T12:00:00.000Z', NOW, 'en')).toBe('5 days ago');
    expect(formatTimeAgo('2026-07-27T12:00:00.000Z', NOW, 'en')).toBe('3 months ago');
    expect(formatTimeAgo('2024-10-27T12:00:00.000Z', NOW, 'en')).toBe('2 years ago');
  });

  it('switches unit exactly at each boundary', () => {
    expect(formatTimeAgo('2026-10-27T11:01:00.000Z', NOW, 'en')).toBe('59 minutes ago');
    expect(formatTimeAgo('2026-10-27T11:00:00.000Z', NOW, 'en')).toBe('1 hour ago');
    expect(formatTimeAgo('2026-10-26T12:00:00.000Z', NOW, 'en')).toBe('yesterday');
  });

  it('reads a moment ago, or a clock ahead of the server, as now', () => {
    expect(formatTimeAgo('2026-10-27T11:59:30.000Z', NOW, 'en')).toBe('this minute');
    expect(formatTimeAgo('2026-10-27T12:05:00.000Z', NOW, 'en')).toBe('this minute');
  });

  it('speaks the reader locale and returns an unreadable date unchanged', () => {
    expect(formatTimeAgo('2026-10-27T11:58:00.000Z', NOW, 'fr')).toBe('il y a 2 minutes');
    expect(formatTimeAgo('soon', NOW, 'en')).toBe('soon');
  });
});
