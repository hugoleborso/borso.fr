import { describe, expect, it } from 'vitest';
import {
  selectLastScoredAt,
  selectScoreWriteIntent,
  selectTargetSongCount,
  selectWriteOutcome,
} from './voting.core';

// @FollowsBlueprint test-pure-unit
describe('voting.core write decisions', () => {
  it('removes a vote scored zero and stores every other score', () => {
    expect(selectScoreWriteIntent(0)).toBe('remove');
    expect(selectScoreWriteIntent(1)).toBe('store');
    expect(selectScoreWriteIntent(3)).toBe('store');
  });

  it('prefers the target the caller asked for, and keeps the stored one otherwise', () => {
    expect(selectTargetSongCount(12, 15)).toBe(12);
    expect(selectTargetSongCount(null, 15)).toBe(15);
    expect(selectTargetSongCount(null, null)).toBeNull();
  });

  it('reads an update that touched no row as a missing setlist', () => {
    expect(selectWriteOutcome(0)).toBe('missing');
    expect(selectWriteOutcome(1)).toBe('written');
  });
});

describe('selectLastScoredAt', () => {
  const EARLIER = new Date('2026-09-14T10:00:00.000Z');
  const LATER = new Date('2026-09-14T12:00:00.000Z');

  it('answers nothing for a member who has scored nothing', () => {
    expect(selectLastScoredAt([])).toBeNull();
  });

  it('answers nothing when the votes carry no time', () => {
    expect(selectLastScoredAt([{}])).toBeNull();
  });

  it('answers the latest time, whichever order the votes arrive in', () => {
    const early = { updatedAt: EARLIER };
    const late = { updatedAt: LATER };
    expect(selectLastScoredAt([early, late])).toBe(LATER.toISOString());
    expect(selectLastScoredAt([late, early])).toBe(LATER.toISOString());
  });
});
