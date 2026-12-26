import { describe, expect, it } from 'vitest';
import { SONG_TEXT_FIELD_MAX_LENGTH } from './input-limits.core';
import {
  hasBothTrackKinds,
  hasRepeatedTrack,
  isDurationTyped,
  keepSpotifyAnswers,
  nameTrackVersion,
  projectCoverTiles,
  resolveEstimatedDuration,
  SOURCE_TRACKS_MAX,
  type SourceTrackInput,
  sumSourceDurations,
  withoutSpotifyAnswers,
} from './source-track.core';

function buildTrack(
  deezerTrackId: string,
  overrides: Partial<SourceTrackInput> = {},
): SourceTrackInput {
  return {
    deezerTrackId,
    deezerAlbumId: `album-${deezerTrackId}`,
    title: `Title ${deezerTrackId}`,
    artist: 'AC/DC',
    durationSeconds: 100,
    isrcs: ['AUAP09000045'],
    ...overrides,
  };
}

const ONE = buildTrack('1', { durationSeconds: 292 });
const TWO = buildTrack('2', { durationSeconds: 200 });
const THREE = buildTrack('3', { durationSeconds: 10 });
const UNTIMED = buildTrack('4', { durationSeconds: null });

// @FollowsBlueprint test-pure-unit
describe('nameTrackVersion', () => {
  it('writes the version after the title', () => {
    expect(nameTrackVersion('Tout donner', '(Pilule violette)')).toBe(
      'Tout donner (Pilule violette)',
    );
  });

  it('leaves alone a title with no version, or that already says it', () => {
    expect(nameTrackVersion('Thunderstruck', null)).toBe('Thunderstruck');
    expect(nameTrackVersion('Thunderstruck (Live)', '(Live)')).toBe('Thunderstruck (Live)');
  });

  it('keeps the title alone when both together pass the length a save takes', () => {
    const longest = 'a'.repeat(SONG_TEXT_FIELD_MAX_LENGTH - ' (Live)'.length);
    expect(nameTrackVersion(longest, '(Live)')).toBe(`${longest} (Live)`);
    expect(nameTrackVersion(`${longest}a`, '(Live)')).toBe(`${longest}a`);
  });
});

// @FollowsBlueprint test-pure-unit
describe('sumSourceDurations', () => {
  it('sums the tracks, and a track with no duration adds nothing', () => {
    expect(sumSourceDurations([ONE, TWO, THREE])).toBe(502);
    expect(sumSourceDurations([ONE, UNTIMED, TWO])).toBe(492);
  });

  it('knows no duration when no track has one', () => {
    expect(sumSourceDurations([UNTIMED])).toBeNull();
    expect(sumSourceDurations([])).toBeNull();
  });
});

describe('resolveEstimatedDuration', () => {
  it('keeps what the member typed when a track is added, removed or moved', () => {
    for (const tracks of [[ONE, TWO], [ONE, TWO, THREE], [ONE], [TWO, ONE]]) {
      expect(resolveEstimatedDuration(330, tracks)).toBe(330);
    }
  });

  it('gives the sum back once the field is empty', () => {
    expect(resolveEstimatedDuration(null, [ONE, TWO])).toBe(492);
  });
});

describe('isDurationTyped', () => {
  it('reads a duration equal to the sum as not typed, in any order of the tracks', () => {
    expect(isDurationTyped(492, [ONE, TWO])).toBe(false);
    expect(isDurationTyped(492, [TWO, ONE])).toBe(false);
  });

  it('reads any other duration as typed, also when no track has one', () => {
    expect(isDurationTyped(330, [ONE, TWO])).toBe(true);
    expect(isDurationTyped(330, [UNTIMED])).toBe(true);
  });

  it('reads no duration, and the duration of a song without source tracks, as not typed', () => {
    expect(isDurationTyped(null, [ONE])).toBe(false);
    expect(isDurationTyped(330, [])).toBe(false);
  });
});

describe('projectCoverTiles', () => {
  const TRACKS = Array.from({ length: SOURCE_TRACKS_MAX }, (_, index) => buildTrack(String(index)));

  it.each([
    [0, 'one', 0, 0],
    [1, 'one', 1, 0],
    [2, 'halves', 2, 0],
    [3, 'tall-and-quarters', 3, 0],
    [4, 'grid', 4, 0],
    [5, 'grid', 3, 2],
    [12, 'grid', 3, 9],
  ])('draws %i tracks as %s, with %i covers and %i hidden', (count, shape, shown, hiddenCount) => {
    expect(projectCoverTiles(TRACKS.slice(0, count))).toStrictEqual({
      shape,
      tiles: TRACKS.slice(0, shown).map(({ deezerTrackId, deezerAlbumId, title }) => ({
        deezerTrackId,
        deezerAlbumId,
        title,
      })),
      hiddenCount,
    });
  });
});

describe('hasBothTrackKinds', () => {
  it('is true only for an own track beside source tracks', () => {
    expect(hasBothTrackKinds({ deezerTrackId: '9', sourceTracks: [ONE] })).toBe(true);
    expect(hasBothTrackKinds({ deezerTrackId: '9', sourceTracks: [] })).toBe(false);
    expect(hasBothTrackKinds({ deezerTrackId: null, sourceTracks: [ONE] })).toBe(false);
  });
});

describe('hasRepeatedTrack', () => {
  it('compares the Deezer tracks, not their titles', () => {
    expect(hasRepeatedTrack([ONE, TWO, { ...ONE, title: 'Live' }])).toBe(true);
    expect(hasRepeatedTrack([ONE, { ...TWO, title: ONE.title }])).toBe(false);
    expect(hasRepeatedTrack([])).toBe(false);
  });
});

describe('withoutSpotifyAnswers', () => {
  it('leaves each track still to ask, in the written order', () => {
    expect(withoutSpotifyAnswers([TWO, ONE])).toStrictEqual([
      { ...TWO, spotifyTrackId: null, spotifyCheckedAt: null },
      { ...ONE, spotifyTrackId: null, spotifyCheckedAt: null },
    ]);
  });
});

describe('keepSpotifyAnswers', () => {
  const CHECKED_AT = '2026-12-26T10:00:00.000Z';
  const FOUND = { ...ONE, spotifyTrackId: 'spotify1', spotifyCheckedAt: CHECKED_AT };
  const ABSENT = { ...TWO, spotifyTrackId: null, spotifyCheckedAt: CHECKED_AT };

  it('keeps the answers through a reorder and an edit, in the written order', () => {
    const renamed = { ...ONE, title: 'Thunderstruck (live)' };
    expect(keepSpotifyAnswers([FOUND, ABSENT], [TWO, renamed])).toStrictEqual([
      ABSENT,
      { ...FOUND, title: 'Thunderstruck (live)' },
    ]);
  });

  it('leaves a new track to ask, and drops the answers of a removed one', () => {
    expect(keepSpotifyAnswers([FOUND], [THREE])).toStrictEqual([
      { ...THREE, spotifyTrackId: null, spotifyCheckedAt: null },
    ]);
  });

  it('asks again when one ISRC of several changed', () => {
    const stored = { ...FOUND, isrcs: ['AUAP09000045', 'GBAYE0601498'] };
    const written = { ...ONE, isrcs: ['AUAP09000045', 'USQX91300108'] };
    expect(keepSpotifyAnswers([stored], [written])).toStrictEqual([
      { ...written, spotifyTrackId: null, spotifyCheckedAt: null },
    ]);
  });

  it.each([[['GBAYE0601498']], [['AUAP09000045', 'GBAYE0601498']], [[]]])(
    'asks again about a track whose ISRCs became %j',
    (isrcs) => {
      const written = { ...ONE, isrcs };
      expect(keepSpotifyAnswers([FOUND], [written])).toStrictEqual([
        { ...written, spotifyTrackId: null, spotifyCheckedAt: null },
      ]);
    },
  );
});
