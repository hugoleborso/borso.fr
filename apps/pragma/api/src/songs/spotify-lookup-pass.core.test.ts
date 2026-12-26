import { describe, expect, it } from 'vitest';
import type { SourceTrack } from '@domain/source-track.core';
import type { SpotifyLookup } from './spotify.core';
import {
  applySourceTrackAnswer,
  countLookups,
  listLookupTargets,
  LOOKUP_PASS_BUDGET_MILLISECONDS,
  LOOKUPS_AT_A_TIME,
  selectNextBatch,
} from './spotify-lookup-pass.core';

const NEVER_ASKED = {
  deezerTrackId: null,
  isrcs: ['USQX91300108'],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  sourceTracks: [],
};
const CHECKED_AT = new Date('2026-12-26T10:00:00.000Z');
const ONE: SourceTrack = {
  deezerTrackId: '1',
  deezerAlbumId: null,
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: ['AUAP09000014'],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
};
const TWO: SourceTrack = { ...ONE, deezerTrackId: '2', isrcs: ['FRX201500001'] };
const FOUND: SpotifyLookup = { kind: 'found', trackId: 'track-1' };
const ABSENT: SpotifyLookup = { kind: 'absent' };
const UNANSWERED: SpotifyLookup = { kind: 'unanswered' };

function listAskedIds(
  songs: Parameters<typeof listLookupTargets>[0],
  firstSongIds: readonly string[] = [],
): string[] {
  return listLookupTargets(songs, firstSongIds).map((target) => target.songId);
}

// @FollowsBlueprint test-pure-unit
describe('listLookupTargets', () => {
  it('keeps a song with a searchable ISRC that Spotify never answered about', () => {
    expect(
      listAskedIds([
        { ...NEVER_ASKED, id: 'one' },
        { ...NEVER_ASKED, id: 'second-isrc', isrcs: ['nope', 'USQX91300108'] },
      ]),
    ).toStrictEqual(['one', 'second-isrc']);
  });

  it('leaves out a song with a track, a dated answer or no searchable ISRC', () => {
    expect(
      listAskedIds([
        { ...NEVER_ASKED, id: 'has-track', spotifyTrackId: 'track-1' },
        { ...NEVER_ASKED, id: 'was-asked', spotifyCheckedAt: new Date(0) },
        { ...NEVER_ASKED, id: 'no-isrc', isrcs: [] },
        { ...NEVER_ASKED, id: 'bad-isrc', isrcs: ['nope'] },
      ]),
    ).toStrictEqual([]);
  });

  it('puts the named songs first, and keeps the order inside each half', () => {
    const songs = ['a', 'b', 'c', 'd'].map((id) => ({ ...NEVER_ASKED, id }));
    expect(listAskedIds(songs, ['d', 'b', 'unknown'])).toStrictEqual(['b', 'd', 'a', 'c']);
  });

  it('asks about the own track of a song that holds no source track', () => {
    const song = { ...NEVER_ASKED, id: 'own', deezerTrackId: '9' };
    expect(listLookupTargets([song], [])).toStrictEqual([
      { songId: 'own', askedDeezerTrackId: '9', isrcs: NEVER_ASKED.isrcs, isSourceTrack: false },
    ]);
  });

  it('asks about each source track never asked, in order, and never about the song itself', () => {
    const sourceTracks = [
      TWO,
      { ...ONE, deezerTrackId: 'found', spotifyTrackId: 'track-1' },
      { ...ONE, deezerTrackId: 'absent', spotifyCheckedAt: CHECKED_AT.toISOString() },
      { ...ONE, deezerTrackId: 'no-isrc', isrcs: [] },
      ONE,
    ];
    expect(listLookupTargets([{ ...NEVER_ASKED, id: 'mashup', sourceTracks }], [])).toStrictEqual([
      { songId: 'mashup', askedDeezerTrackId: '2', isrcs: TWO.isrcs, isSourceTrack: true },
      { songId: 'mashup', askedDeezerTrackId: '1', isrcs: ONE.isrcs, isSourceTrack: true },
    ]);
  });
});

describe('applySourceTrackAnswer', () => {
  const ANSWER = {
    deezerTrackId: ONE.deezerTrackId,
    isrcs: ONE.isrcs,
    spotifyTrackId: 'track-1',
    checkedAt: CHECKED_AT,
  };

  it.each(['track-1', null])('dates the answer %s on the track asked about only', (trackId) => {
    const answer = { ...ANSWER, spotifyTrackId: trackId };
    expect(applySourceTrackAnswer([TWO, ONE], answer)).toStrictEqual([
      TWO,
      { ...ONE, spotifyTrackId: trackId, spotifyCheckedAt: CHECKED_AT.toISOString() },
    ]);
  });

  it('leaves another track holding the same ISRC still to ask', () => {
    const sameRecording = { ...ONE, deezerTrackId: '3' };
    expect(applySourceTrackAnswer([sameRecording, ONE], ANSWER)?.[0]).toStrictEqual(sameRecording);
  });

  it.each([
    ['the track left the list', [TWO]],
    ['its ISRCs changed', [{ ...ONE, isrcs: ['USQX91300108'] }]],
    ['it was answered meanwhile', [{ ...ONE, spotifyCheckedAt: '2026-12-25T10:00:00.000Z' }]],
    ['the list was emptied', []],
  ])('drops the answer when %s', (_, tracks) => {
    expect(applySourceTrackAnswer(tracks, ANSWER)).toBeNull();
  });
});

describe('selectNextBatch', () => {
  const queue = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('asks four songs at a time, then what is left, then nothing', () => {
    expect(LOOKUPS_AT_A_TIME).toBe(4);
    expect(selectNextBatch(queue, { lookups: [], elapsedMilliseconds: 0 })).toStrictEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
    const firstFour = [FOUND, ABSENT, FOUND, FOUND];
    expect(selectNextBatch(queue, { lookups: firstFour, elapsedMilliseconds: 0 })).toStrictEqual([
      'e',
      'f',
    ]);
    expect(
      selectNextBatch(queue, { lookups: [...firstFour, FOUND, ABSENT], elapsedMilliseconds: 0 }),
    ).toStrictEqual([]);
  });

  it('stops once one lookup got no answer', () => {
    expect(
      selectNextBatch(queue, {
        lookups: [FOUND, UNANSWERED, FOUND, FOUND],
        elapsedMilliseconds: 0,
      }),
    ).toStrictEqual([]);
  });

  it('stops at the time budget, half of the 20 seconds a request may take', () => {
    expect(LOOKUP_PASS_BUDGET_MILLISECONDS).toBe(10_000);
    expect(selectNextBatch(queue, { lookups: [], elapsedMilliseconds: 9_999 })).toHaveLength(4);
    expect(selectNextBatch(queue, { lookups: [], elapsedMilliseconds: 10_000 })).toStrictEqual([]);
  });
});

describe('countLookups', () => {
  it('counts each kind of answer', () => {
    expect(countLookups([FOUND, FOUND, FOUND, ABSENT, ABSENT, UNANSWERED])).toStrictEqual({
      asked: 6,
      found: 3,
      absent: 2,
      unanswered: 1,
    });
  });
});
