import { describe, expect, it } from 'vitest';
import {
  countMinutes,
  describeGameMoment,
  formatAverage,
  formatShare,
  readOwnWinningPoints,
} from './history-format.utils';

const NOW = new Date(2026, 11, 20, 23, 30);

// @FollowsBlueprint test-pure-unit
describe('the words a history row uses for a moment', () => {
  it('names a game of today and of yesterday by its time', () => {
    expect(
      describeGameMoment(new Date(2026, 11, 20, 21, 10).toISOString(), NOW, 'fr'),
    ).toMatchObject({
      day: 'today',
      hours: '21',
      minutes: '10',
    });
    expect(
      describeGameMoment(new Date(2026, 11, 19, 22, 5).toISOString(), NOW, 'fr'),
    ).toMatchObject({
      day: 'yesterday',
      minutes: '05',
    });
  });

  it('names an older game by its weekday and date, capitalised, with the year only when it differs', () => {
    expect(describeGameMoment(new Date(2026, 11, 15, 20).toISOString(), NOW, 'fr')).toMatchObject({
      day: 'earlier',
      date: 'Mardi 15 déc.',
    });
    expect(describeGameMoment(new Date(2026, 11, 15, 20).toISOString(), NOW, 'en').date).toBe(
      'Tuesday, Dec 15',
    );
    expect(describeGameMoment(new Date(2025, 11, 15, 20).toISOString(), NOW, 'fr').date).toContain(
      '2025',
    );
  });

  it('keeps the date as a sentence reads it, without the capital a row starts with', () => {
    const older = new Date(2026, 11, 15, 20).toISOString();
    expect(describeGameMoment(older, NOW, 'fr').phraseDate).toBe('mardi 15 déc.');
    expect(describeGameMoment(older, NOW, 'en').phraseDate).toBe('Tuesday, Dec 15');
  });

  it('counts a duration in whole minutes, at least one', () => {
    expect(countMinutes(42 * 60 + 20)).toBe(42);
    expect(countMinutes(5)).toBe(1);
  });

  it('formats a share as a percentage and an average with one decimal', () => {
    expect(formatShare(2 / 3, 'en')).toBe('67%');
    expect(formatAverage(26 / 3, 'en')).toBe('8.7');
    expect(formatAverage(26 / 3, 'fr')).toBe('8,7');
  });
});

describe('the points coin on a game you won', () => {
  const seats = [
    { seat: 0, points: 10 },
    { seat: 1, points: 6 },
  ];

  it('shows your points when you won', () => {
    expect(readOwnWinningPoints({ ownSeat: 0, winner: 0, seats })).toBe(10);
  });

  it('shows nothing when someone else won, nobody won yet or the points are unknown', () => {
    expect(readOwnWinningPoints({ ownSeat: 1, winner: 0, seats })).toBeNull();
    expect(readOwnWinningPoints({ ownSeat: 0, winner: null, seats })).toBeNull();
    expect(readOwnWinningPoints({ ownSeat: 2, winner: 2, seats })).toBeNull();
  });
});
