import { describe, expect, it } from 'vitest';
import type { RaceEditionDto } from '../../lib/race.types';
import {
  hasEditionEnded,
  isEditionLive,
  isRaceOver,
  listArchivedEditions,
  listUpcomingEditions,
  projectNextLoopBoundaryMs,
  isShowingAnnouncement,
  readCorrectionInstant,
  selectRaceClockMs,
  selectRacingEdition,
  selectSpectatorView,
} from './spectator.core';

const HOUR_MS = 60 * 60 * 1000;

function buildEdition(overrides: Partial<RaceEditionDto> = {}): RaceEditionDto {
  return {
    slug: 'lepin-2026',
    displayName: 'Last Loop Lépin 2026',
    startsAt: '2026-06-13T04:00:00.000Z',
    endsAt: '2026-06-13T20:00:00.000Z',
    sunriseAt: '2026-06-13T03:45:00.000Z',
    sunsetAt: '2026-06-13T19:45:00.000Z',
    intervalMinutes: 60,
    status: 'live',
    gpx: {
      distanceMeters: 5_800,
      elevationGainMeters: 250,
      trackJson: { points: [] },
      startLatLng: { lat: 45.55, lng: 5.78 },
    },
    ...overrides,
  };
}

const START_MS = new Date('2026-06-13T04:00:00.000Z').getTime();
const END_MS = new Date('2026-06-13T20:00:00.000Z').getTime();

// @FollowsBlueprint test-pure-unit
describe('selectSpectatorView', () => {
  it('waits when there is no edition', () => {
    expect(selectSpectatorView(null)).toBe('waiting');
  });

  it('waits while the edition is still in setup', () => {
    expect(selectSpectatorView(buildEdition({ status: 'setup' }))).toBe('waiting');
  });

  it('shows the race once the edition is live', () => {
    expect(selectSpectatorView(buildEdition())).toBe('racing');
  });

  it('keeps showing the race once the edition is finished', () => {
    expect(selectSpectatorView(buildEdition({ status: 'finished' }))).toBe('racing');
  });
});

describe('isRaceOver', () => {
  it('is false for a live race whose standings still have runners', () => {
    expect(isRaceOver(buildEdition(), false)).toBe(false);
  });

  it('is true once the operator closed the edition', () => {
    expect(isRaceOver(buildEdition({ status: 'finished' }), false)).toBe(true);
  });

  it('is true once the standings report the race ended', () => {
    expect(isRaceOver(buildEdition(), true)).toBe(true);
  });
});

describe('hasEditionEnded', () => {
  it('is false for a live edition one instant before its end', () => {
    expect(hasEditionEnded(buildEdition(), END_MS - 1)).toBe(false);
  });

  it('is true for a live edition from its end on', () => {
    expect(hasEditionEnded(buildEdition(), END_MS)).toBe(true);
  });

  it('is true for a finished edition before its end', () => {
    expect(hasEditionEnded(buildEdition({ status: 'finished' }), START_MS)).toBe(true);
  });
});

describe('isEditionLive', () => {
  it('is false when there is no edition', () => {
    expect(isEditionLive(null, START_MS)).toBe(false);
  });

  it('is true for a live edition before its end', () => {
    expect(isEditionLive(buildEdition(), END_MS - 1)).toBe(true);
  });

  it('is false for a live edition past its end', () => {
    expect(isEditionLive(buildEdition(), END_MS)).toBe(false);
  });

  it('is false for a finished edition', () => {
    expect(isEditionLive(buildEdition({ status: 'finished' }), START_MS)).toBe(false);
  });

  it('is false for an edition in setup', () => {
    expect(isEditionLive(buildEdition({ status: 'setup' }), START_MS)).toBe(false);
  });
});

describe('projectNextLoopBoundaryMs', () => {
  it('returns the start before the gun', () => {
    expect(projectNextLoopBoundaryMs(buildEdition(), START_MS - HOUR_MS)).toBe(START_MS);
  });

  it('returns the start at the gun', () => {
    expect(projectNextLoopBoundaryMs(buildEdition(), START_MS)).toBe(START_MS);
  });

  it('returns the next top of the hour mid race', () => {
    expect(projectNextLoopBoundaryMs(buildEdition(), START_MS + HOUR_MS / 2)).toBe(
      START_MS + HOUR_MS,
    );
  });

  it('returns the end at the cut off', () => {
    expect(projectNextLoopBoundaryMs(buildEdition(), END_MS)).toBe(END_MS);
  });

  it('returns the end past the cut off', () => {
    expect(projectNextLoopBoundaryMs(buildEdition(), END_MS + HOUR_MS)).toBe(END_MS);
  });
});

describe('selectRaceClockMs', () => {
  const ENTRIES = [
    { status: { kind: 'in-race', lastLoop: 3 } },
    { status: { kind: 'dnf', outAtLoop: 2, reason: 'late' } },
  ] as const;

  it('follows the wall clock while the race runs', () => {
    expect(selectRaceClockMs(buildEdition(), ENTRIES, START_MS + 9 * HOUR_MS, false)).toBe(
      START_MS + 9 * HOUR_MS,
    );
  });

  it('freezes one instant before the top that closed the deepest loop once the race is over', () => {
    expect(selectRaceClockMs(buildEdition(), ENTRIES, START_MS + 9 * HOUR_MS, true)).toBe(
      START_MS + 3 * HOUR_MS - 1,
    );
  });

  it('keeps the wall clock when it is still before that top', () => {
    expect(selectRaceClockMs(buildEdition(), ENTRIES, START_MS + HOUR_MS, true)).toBe(
      START_MS + HOUR_MS,
    );
  });

  it('freezes on the first loop when nobody completed one', () => {
    expect(selectRaceClockMs(buildEdition(), [], START_MS + 9 * HOUR_MS, true)).toBe(
      START_MS + HOUR_MS - 1,
    );
  });
});

describe('listUpcomingEditions', () => {
  it('keeps the announced editions only, the soonest first', () => {
    const editions = [
      buildEdition({ slug: 'later', status: 'setup', startsAt: '2028-05-01T04:00:00.000Z' }),
      buildEdition({ slug: 'sooner', status: 'setup', startsAt: '2027-05-01T04:00:00.000Z' }),
      buildEdition({ slug: 'done', status: 'finished' }),
      buildEdition({ slug: 'live-one' }),
    ];
    expect(listUpcomingEditions(editions).map((edition) => edition.slug)).toEqual([
      'sooner',
      'later',
    ]);
  });
});

describe('listArchivedEditions', () => {
  it('orders the finished editions with the most recent first', () => {
    const editions = [
      buildEdition({ slug: 'old', status: 'finished', endsAt: '2024-06-13T20:00:00.000Z' }),
      buildEdition({ slug: 'recent', status: 'finished', endsAt: '2025-06-13T20:00:00.000Z' }),
      buildEdition({ slug: 'live-one' }),
    ];
    expect(listArchivedEditions(editions).map((edition) => edition.slug)).toEqual([
      'recent',
      'old',
    ]);
  });
});

describe('readCorrectionInstant', () => {
  it('returns null when no correction has landed', () => {
    expect(readCorrectionInstant(null)).toBeNull();
  });

  it('parses the recorded instant', () => {
    expect(readCorrectionInstant('2026-06-13T07:30:00.000Z')).toEqual(
      new Date('2026-06-13T07:30:00.000Z'),
    );
  });
});

describe('selectRacingEdition', () => {
  it('returns nothing when there is no edition', () => {
    expect(selectRacingEdition(null)).toBeNull();
  });

  it('returns nothing while the edition is still in setup', () => {
    expect(selectRacingEdition(buildEdition({ status: 'setup' }))).toBeNull();
  });

  it('returns the edition once it is live', () => {
    expect(selectRacingEdition(buildEdition())?.slug).toBe('lepin-2026');
  });
});

describe('isShowingAnnouncement', () => {
  it('is false when the edition request failed', () => {
    expect(isShowingAnnouncement(true, null)).toBe(false);
  });

  it('is true when there is no edition and the request succeeded', () => {
    expect(isShowingAnnouncement(false, null)).toBe(true);
  });

  it('is false once the edition is live', () => {
    expect(isShowingAnnouncement(false, buildEdition())).toBe(false);
  });
});
