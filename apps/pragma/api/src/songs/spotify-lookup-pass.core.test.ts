import { describe, expect, it } from 'vitest';
import type { SpotifyLookup } from './spotify.core';
import {
  countLookups,
  listSongsToAsk,
  LOOKUP_PASS_BUDGET_MILLISECONDS,
  LOOKUPS_AT_A_TIME,
  selectNextBatch,
} from './spotify-lookup-pass.core';

const NEVER_ASKED = { isrcs: ['USQX91300108'], spotifyTrackId: null, spotifyCheckedAt: null };
const FOUND: SpotifyLookup = { kind: 'found', trackId: 'track-1' };
const ABSENT: SpotifyLookup = { kind: 'absent' };
const UNANSWERED: SpotifyLookup = { kind: 'unanswered' };

function listAskedIds(
  songs: Parameters<typeof listSongsToAsk>[0],
  firstSongIds: readonly string[] = [],
): string[] {
  return listSongsToAsk(songs, firstSongIds).map((song) => song.id);
}

// @FollowsBlueprint test-pure-unit
describe('listSongsToAsk', () => {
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
