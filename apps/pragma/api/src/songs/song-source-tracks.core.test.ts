import { describe, expect, it } from 'vitest';
import {
  isSaveMergedWithStoredTracks,
  resolveSavedDuration,
  SOURCE_TRACKS_MAX,
} from '@domain/source-track.core';
import {
  clearOwnTrackOfSourcedSave,
  isOwnTrackOnlySave,
  mergeSavedSourceTracks,
  mergeSourceTracks,
} from './song-source-tracks.core';

function track(durationSeconds: number | null, deezerTrackId = 'deezer-1') {
  return {
    deezerTrackId,
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds,
    isrcs: [],
    spotifyTrackId: null,
    spotifyCheckedAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('clearOwnTrackOfSourcedSave', () => {
  it('empties every field of the own track when the save names source tracks', () => {
    const save = { title: 'Mashup', album: 'Discovery', sourceTracks: [track(200)] };
    expect(clearOwnTrackOfSourcedSave(save)).toStrictEqual({
      title: 'Mashup',
      sourceTracks: [track(200)],
      deezerTrackId: null,
      deezerAlbumId: null,
      album: null,
      isrcs: [],
      spotifyTrackId: null,
      spotifyCheckedAt: null,
    });
  });

  it.each([{ deezerTrackId: '1' }, { deezerTrackId: '1', sourceTracks: [] }])(
    'leaves a save without source tracks as it is',
    (save) => {
      expect(clearOwnTrackOfSourcedSave(save)).toBe(save);
    },
  );
});

describe('isOwnTrackOnlySave', () => {
  it.each([
    { deezerTrackId: '1' },
    { deezerAlbumId: '302127' },
    { album: 'Discovery' },
    { isrcs: ['USQX91300108'] },
    { spotifyTrackId: '5CMjjywI0eZMixPeqNd75R' },
  ])('is a save that names %o and says nothing of source tracks', (ownTrack) => {
    expect(isOwnTrackOnlySave(ownTrack)).toBe(true);
    expect(isOwnTrackOnlySave({ ...ownTrack, sourceTracks: [] })).toBe(false);
  });

  it('is not a save that empties the own track or names none of it', () => {
    expect(isOwnTrackOnlySave({ deezerTrackId: null, album: null, isrcs: [] })).toBe(false);
    expect(isOwnTrackOnlySave({})).toBe(false);
  });
});

describe('isSaveMergedWithStoredTracks', () => {
  it('is a save that names source tracks or empties the duration', () => {
    expect(isSaveMergedWithStoredTracks({ sourceTracks: [] })).toBe(true);
    expect(isSaveMergedWithStoredTracks({ durationSeconds: null })).toBe(true);
    expect(isSaveMergedWithStoredTracks({ durationSeconds: 330 })).toBe(false);
    expect(isSaveMergedWithStoredTracks({})).toBe(false);
  });
});

describe('resolveSavedDuration', () => {
  const sourceTracks = [track(200), track(100, 'deezer-2')];

  it('takes the duration the save names, else the sum of its source tracks', () => {
    expect(resolveSavedDuration({ durationSeconds: 330, sourceTracks })).toBe(330);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks })).toBe(300);
    expect(resolveSavedDuration({ sourceTracks })).toBe(300);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks: [] })).toBeNull();
  });

  it('keeps a stored duration a member typed, and brings the sum back when the save empties it', () => {
    const stored = { durationSeconds: 330, sourceTracks: [track(200)] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(330);
    expect(resolveSavedDuration({ durationSeconds: null, sourceTracks }, stored)).toBe(300);
  });

  it('follows the source tracks when the stored duration was their sum', () => {
    const stored = { durationSeconds: 200, sourceTracks: [track(200)] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(300);
    expect(resolveSavedDuration({ sourceTracks: [] }, stored)).toBeNull();
  });

  it('replaces the duration of the own track, and keeps it when no source track is added', () => {
    const stored = { durationSeconds: 250, sourceTracks: [] };
    expect(resolveSavedDuration({ sourceTracks }, stored)).toBe(300);
    expect(resolveSavedDuration({ sourceTracks: [] }, stored)).toBe(250);
  });
});

function tracks(ids: string): ReturnType<typeof track>[] {
  return ids.split('').map((id) => track(null, id));
}

function mergeIds(seen: string, stored: string, written: string): string {
  const merge = mergeSourceTracks(seen.split(''), tracks(stored), tracks(written));
  if (merge.kind === 'conflict') return 'conflict';
  return merge.tracks.map(({ deezerTrackId }) => deezerTrackId).join('');
}

describe('mergeSourceTracks', () => {
  it('reads each change against the list its author saw, as additions, removals and a new order', () => {
    expect(mergeIds('ABC', 'BCD', 'AECB')).toBe('ECDB');
    expect(mergeIds('ABC', 'AECB', 'BCD')).toBe('ECDB');
  });

  it.each([
    ['AB', 'ABC', 'BA', 'BCA'],
    ['AB', 'BA', 'ABC', 'BCA'],
    ['AB', 'CAB', 'BA', 'CBA'],
    ['AB', 'BA', 'CAB', 'CBA'],
    ['AB', 'ACB', 'ABD', 'ACBD'],
    ['AB', 'ABD', 'ACB', 'ACBD'],
    ['AB', 'ABC', 'ABC', 'ABC'],
    ['ABC', 'CAB', 'CAB', 'CAB'],
    ['ABC', 'CABD', 'ECAB', 'ECABD'],
  ])(
    'merges an order, an addition and the same change made twice: seen %s, stored %s, written %s',
    (seen, stored, written, merged) => {
      expect(mergeIds(seen, stored, written)).toBe(merged);
    },
  );

  it.each([
    ['AB', 'B', 'ABC', 'BC'],
    ['AB', 'ABC', 'B', 'BC'],
    ['ABC', 'AC', 'CBA', 'CA'],
    ['ABC', 'CBA', 'AC', 'CA'],
    ['AB', '', 'BA', ''],
    ['AB', 'BA', '', ''],
    ['ABC', 'BC', 'AC', 'C'],
  ])(
    'keeps a removed track removed and an added one added: seen %s, stored %s, written %s',
    (seen, stored, written, merged) => {
      expect(mergeIds(seen, stored, written)).toBe(merged);
    },
  );

  it.each([
    ['ABC', 'BAC', 'CBA'],
    ['ABC', 'CBA', 'BAC'],
    ['ABCD', 'BACD', 'ACB'],
  ])('refuses two different orders: seen %s, stored %s, written %s', (seen, stored, written) => {
    expect(mergeIds(seen, stored, written)).toBe('conflict');
  });

  it('judges an order on the tracks both members kept', () => {
    expect(mergeIds('ABC', 'AB', 'CAB')).toBe('AB');
    expect(mergeIds('ABC', 'CAB', 'AB')).toBe('AB');
    expect(mergeIds('ABC', 'BA', 'CAB')).toBe('BA');
  });

  it('applies as it is sent a change whose author saw the stored list', () => {
    expect(mergeIds('ABC', 'ABC', 'CDA')).toBe('CDA');
    expect(mergeIds('', '', 'AB')).toBe('AB');
    expect(mergeSourceTracks(['A', 'B'], tracks('AB'), tracks('BA'))).toMatchObject({
      isMerged: false,
    });
  });

  it('says a list was merged once the stored one is not the one its author saw', () => {
    const merged = { isMerged: true };
    expect(mergeSourceTracks(['A', 'B'], tracks('ABC'), tracks('BA'))).toMatchObject(merged);
    expect(mergeSourceTracks(['A', 'B'], tracks('BA'), tracks('AB'))).toMatchObject(merged);
    expect(mergeSourceTracks(['A', 'B'], tracks('A'), tracks('AB'))).toMatchObject(merged);
    expect(mergeSourceTracks(['A', 'B', 'C'], tracks('ACB'), tracks('ABC'))).toMatchObject(merged);
  });

  it('reads a list its author names with one track twice as if named once', () => {
    expect(mergeIds('AAB', 'ABC', 'BA')).toBe('BCA');
  });

  it('keeps a written track as its author sent it, and a track only stored as it is stored', () => {
    const stored = [track(200, 'A'), track(100, 'C')];
    const written = [{ ...track(292, 'A'), title: 'Renamed' }];

    expect(mergeSourceTracks(['A'], stored, written)).toStrictEqual({
      kind: 'merged',
      tracks: [{ ...track(292, 'A'), title: 'Renamed' }, track(100, 'C')],
      isMerged: true,
    });
  });

  it('refuses a merge that would hold more tracks than a song can', () => {
    const letters = 'ABCDEFGHIJKLMNOP';
    const seen = letters.slice(0, SOURCE_TRACKS_MAX - 1);
    const full = letters.slice(0, SOURCE_TRACKS_MAX);

    expect(mergeIds(seen, full, `${seen}Z`)).toBe('conflict');
    expect(mergeIds(seen, seen, `${seen}Z`)).toBe(`${seen}Z`);
    expect(mergeIds(seen, full, seen)).toBe(full);
  });
});

describe('mergeSavedSourceTracks', () => {
  const stored = { deezerTrackId: null, sourceTracks: tracks('ABC') };
  const ownTrack = { deezerTrackId: '1', sourceTracks: [] };

  it('leaves a save that names no list seen, or no source track, as it is sent', () => {
    expect(mergeSavedSourceTracks({ sourceTracks: tracks('BA') }, stored)).toStrictEqual({
      kind: 'merged',
      tracks: tracks('BA'),
      isMerged: false,
    });
    expect(mergeSavedSourceTracks({ sourceTracksSeen: ['A'] }, stored)).toStrictEqual({
      kind: 'merged',
      tracks: undefined,
      isMerged: false,
    });
  });

  it('merges a save that names the list its author saw', () => {
    const save = { sourceTracks: tracks('BA'), sourceTracksSeen: ['A', 'B'] };
    expect(mergeSavedSourceTracks(save, stored)).toStrictEqual({
      kind: 'merged',
      tracks: tracks('BCA'),
      isMerged: true,
    });
  });

  it('refuses two orders, and a save changing tracks of a song that took an own track meanwhile', () => {
    const reordered = { sourceTracks: tracks('CBA'), sourceTracksSeen: ['A', 'B', 'C'] };
    const conflict = { kind: 'conflict' };
    expect(
      mergeSavedSourceTracks(reordered, { ...stored, sourceTracks: tracks('BAC') }),
    ).toStrictEqual(conflict);
    expect(mergeSavedSourceTracks(reordered, ownTrack)).toStrictEqual(conflict);
    expect(
      mergeSavedSourceTracks(
        { ...reordered, deezerTrackId: '1' },
        { ...stored, sourceTracks: tracks('BAC') },
      ),
    ).toStrictEqual(conflict);
  });

  it('takes source tracks on a song whose own track the author saw, and an emptied list', () => {
    const sourced = { sourceTracks: tracks('A'), sourceTracksSeen: [] };
    const emptied = { sourceTracks: [], sourceTracksSeen: ['A'] };
    expect(mergeSavedSourceTracks(sourced, ownTrack)).toMatchObject({ tracks: tracks('A') });
    expect(mergeSavedSourceTracks(emptied, ownTrack)).toMatchObject({ tracks: [] });
  });

  it('refuses an own track beside the source tracks another member added meanwhile', () => {
    const swapped = { deezerTrackId: '1', sourceTracks: [], sourceTracksSeen: ['A', 'B'] };
    const seenWhole = { ...swapped, sourceTracksSeen: ['A', 'B', 'C'] };
    expect(mergeSavedSourceTracks(swapped, stored)).toStrictEqual({ kind: 'conflict' });
    expect(mergeSavedSourceTracks(seenWhole, stored)).toMatchObject({ tracks: [] });
    expect(mergeSavedSourceTracks({ ...swapped, deezerTrackId: null }, stored)).toMatchObject({
      tracks: tracks('C'),
    });
    expect(mergeSavedSourceTracks({ ...swapped, deezerTrackId: undefined }, stored)).toMatchObject({
      tracks: tracks('C'),
    });
  });
});
