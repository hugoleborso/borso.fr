import { describe, expect, it } from 'vitest';
import {
  listClosingConflicts,
  readVoteSettingsSeen,
  selectLastScoredAt,
  selectScoreWriteIntent,
  selectWriteOutcome,
} from './voting.core';

// @FollowsBlueprint test-pure-unit
describe('voting.core write decisions', () => {
  it('removes a vote scored zero and stores every other score', () => {
    expect(selectScoreWriteIntent(0)).toBe('remove');
    expect(selectScoreWriteIntent(1)).toBe('store');
    expect(selectScoreWriteIntent(3)).toBe('store');
  });

  it('reads an update that touched no row as a missing setlist', () => {
    expect(selectWriteOutcome(0)).toBe('missing');
    expect(selectWriteOutcome(1)).toBe('written');
  });
});

describe('readVoteSettingsSeen', () => {
  it('reads a state seen as none as closed, and keeps the rest of what was seen', () => {
    expect(readVoteSettingsSeen({ status: null, targetSongCount: 12 })).toEqual({
      status: 'locked',
      targetSongCount: 12,
    });
  });

  it('keeps as it was a state that was named, and a change that names none', () => {
    expect(readVoteSettingsSeen({ status: 'voting' })).toEqual({ status: 'voting' });
    expect(readVoteSettingsSeen({ targetSongCount: 12 })).toEqual({ targetSongCount: 12 });
    expect(readVoteSettingsSeen(undefined)).toBeUndefined();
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

describe('listClosingConflicts', () => {
  const PLAIN = { energy: null, lineupOverride: null, keyOverride: null, capo: null, notes: '' };
  const opener = { id: 'opener', songId: 'song-1', position: 0, ...PLAIN, notes: 'Slow' };
  const pause = { id: 'pause', label: 'Bar', position: 1 };
  const closer = { id: 'closer', songId: 'song-2', position: 2, ...PLAIN };
  const removed = { entries: [closer, opener], breaks: [pause] };
  const seen = [opener, pause, closer];

  it('finds none when the author saw every item as it is, whatever they carry', () => {
    expect(listClosingConflicts(seen, removed)).toStrictEqual([]);
  });

  it('finds none when the author did not say what they saw', () => {
    expect(listClosingConflicts(undefined, removed)).toStrictEqual([]);
  });

  it.each([
    [{ songId: 'song-3' }, ['songId']],
    [{ energy: 3 }, ['energy']],
    [{ lineupOverride: { ada: ['bass'] } }, ['lineupOverride']],
    [{ keyOverride: 'Am' }, ['keyOverride']],
    [{ capo: 2 }, ['capo']],
    [{ notes: 'Fast' }, ['notes']],
  ])('names what a song holds that its author never saw: %j', (change, fields) => {
    const changed = { entries: [opener, { ...closer, ...change }], breaks: [pause] };
    expect(listClosingConflicts(seen, changed)).toStrictEqual(fields);
  });

  it('names the label of a break renamed since, and not of one whose label was cleared', () => {
    const renamed = { ...removed, breaks: [{ ...pause, label: 'Long bar' }] };
    const unnamed = { ...removed, breaks: [{ ...pause, label: '' }] };
    expect(listClosingConflicts(seen, renamed)).toStrictEqual(['label']);
    expect(listClosingConflicts(seen, unnamed)).toStrictEqual([]);
  });

  it('finds none in a note cleared since, because a close erases it too', () => {
    const cleared = { ...removed, entries: [{ ...opener, notes: '' }, closer] };
    expect(listClosingConflicts(seen, cleared)).toStrictEqual([]);
  });

  it('names an order changed since, and one part once', () => {
    const swappedSongs = [
      { ...opener, position: 2, notes: 'Fast' },
      { ...closer, position: 0, notes: 'Loud' },
    ];
    expect(listClosingConflicts(seen, { entries: swappedSongs, breaks: [pause] })).toStrictEqual([
      'notes',
      'order',
    ]);
  });

  it('finds none in an item removed since', () => {
    expect(listClosingConflicts(seen, { entries: [closer], breaks: [pause] })).toStrictEqual([]);
  });
});
