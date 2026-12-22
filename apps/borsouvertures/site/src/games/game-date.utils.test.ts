import { expect, it, vi } from 'vitest';
import { formatGameDate, formatRecentGameDate } from './game-date.utils';

// @FollowsBlueprint test-pure-unit
it('writes the day of a game in the language of the reader, again and again', () => {
  expect(formatGameDate('2026-12-10T12:00:00.000Z', 'en')).toBe('Dec 10, 2026');
  expect(formatGameDate('2026-12-10T12:00:00.000Z', 'fr')).toBe('10 déc. 2026');
  expect(formatGameDate('2025-02-03T12:00:00.000Z', 'en')).toBe('Feb 3, 2025');
});

it('leaves the current year out of the list', () => {
  expect(formatRecentGameDate('2026-12-10T12:00:00.000Z', 'fr', 2026)).toBe('10 déc.');
  expect(formatRecentGameDate('2025-12-10T12:00:00.000Z', 'fr', 2026)).toBe('10 déc. 2025');
});

it('builds one formatter per language, because a list of games asks thousands of times', () => {
  const { DateTimeFormat } = Intl;
  const buildFormatter = vi
    .spyOn(Intl, 'DateTimeFormat')
    .mockImplementation(function buildRealFormatter(language, options) {
      return new DateTimeFormat(language, options);
    });
  expect(formatGameDate('2026-12-10T12:00:00.000Z', 'en-GB')).toBe('10 Dec 2026');
  expect(formatGameDate('2025-02-03T12:00:00.000Z', 'en-GB')).toBe('3 Feb 2025');
  expect(buildFormatter).toHaveBeenCalledOnce();
});
