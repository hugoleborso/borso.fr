import { describe, expect, it } from 'vitest';
import {
  compactLineup,
  listOrphanMemberIds,
  formatSetlistOrder,
  instrumentFamilyMap,
  lineupOf,
  restrictToVerticalAxis,
  selectUnwarnedMemberIds,
  tonalityLabelFor,
  toEntrySheetSong,
} from './setlist-editor.utils';

describe('tonalityLabelFor', () => {
  it('returns null for an undefined song', () => {
    expect(tonalityLabelFor(undefined)).toBe(null);
  });

  it('returns null when the start tonality is null', () => {
    expect(
      tonalityLabelFor({
        id: 's1',
        title: 't',
        sourceTracks: [],
        artist: 'a',
        defaultLineup: {},
        tonalityStart: null,
      }),
    ).toBe(null);
  });

  it('returns null when only the end tonality is known', () => {
    expect(
      tonalityLabelFor({
        id: 's1',
        title: 't',
        sourceTracks: [],
        artist: 'a',
        defaultLineup: {},
        tonalityStart: null,
        tonalityEnd: 'G',
      }),
    ).toBe(null);
  });

  it('returns the start tonality alone when the end matches', () => {
    expect(
      tonalityLabelFor({
        id: 's1',
        title: 't',
        sourceTracks: [],
        artist: 'a',
        defaultLineup: {},
        tonalityStart: 'C',
        tonalityEnd: 'C',
      }),
    ).toBe('C');
  });

  it('returns the start tonality alone when the end is null', () => {
    expect(
      tonalityLabelFor({
        id: 's1',
        title: 't',
        sourceTracks: [],
        artist: 'a',
        defaultLineup: {},
        tonalityStart: 'C',
        tonalityEnd: null,
      }),
    ).toBe('C');
  });

  it('returns the arrow form when the end differs', () => {
    expect(
      tonalityLabelFor({
        id: 's1',
        title: 't',
        sourceTracks: [],
        artist: 'a',
        defaultLineup: {},
        tonalityStart: 'C',
        tonalityEnd: 'G',
      }),
    ).toBe('C → G');
  });
});

describe('instrumentFamilyMap', () => {
  it('keys instruments by id and exposes their family', () => {
    const map = instrumentFamilyMap([
      { id: 'i1', name: 'Guitar', family: 'harmonic' },
      { id: 'i2', name: 'Drums', family: 'percussive' },
    ]);
    expect(map).toEqual({
      i1: { family: 'harmonic' },
      i2: { family: 'percussive' },
    });
  });
});

describe('lineupOf', () => {
  it('returns the override when present', () => {
    const lineup = lineupOf(
      { songId: 's1', lineupOverride: { m1: ['i1'] } },
      {
        s1: { id: 's1', title: 't', sourceTracks: [], artist: 'a', defaultLineup: { m1: ['iX'] } },
      },
    );
    expect(lineup).toEqual({ m1: ['i1'] });
  });

  it('falls back to the song default lineup when no override', () => {
    const lineup = lineupOf(
      { songId: 's1', lineupOverride: null },
      {
        s1: { id: 's1', title: 't', sourceTracks: [], artist: 'a', defaultLineup: { m1: ['iX'] } },
      },
    );
    expect(lineup).toEqual({ m1: ['iX'] });
  });

  it('has no lineup to give for a song it does not know', () => {
    expect(lineupOf({ songId: 's-missing', lineupOverride: null }, {})).toBeNull();
    expect(lineupOf({ songId: 's1', lineupOverride: { m1: ['i1'] } }, undefined)).toBeNull();
  });
});

describe('compactLineup', () => {
  it('keeps a lineup nobody knows unknown', () => {
    expect(compactLineup(null)).toBeNull();
  });

  it('drops the members holding nothing', () => {
    expect(compactLineup({ m1: ['i1'], m2: [] })).toEqual({ m1: ['i1'] });
  });

  it('keeps every instrument of a member holding two', () => {
    expect(compactLineup({ m1: ['i1', 'i2'] })).toEqual({ m1: ['i1', 'i2'] });
  });

  it('returns an empty object for an empty lineup', () => {
    expect(compactLineup({})).toEqual({});
  });
});

describe('listOrphanMemberIds', () => {
  it('returns an empty list when every member is known', () => {
    expect(listOrphanMemberIds({ m1: ['i1'], m2: ['i2'] }, new Set(['m1', 'm2']))).toEqual([]);
  });

  it('returns the lineup keys absent from the known set', () => {
    expect(listOrphanMemberIds({ m1: ['i1'], mGhost: ['i2'] }, new Set(['m1']))).toEqual([
      'mGhost',
    ]);
  });

  it('returns an empty list when the lineup is empty', () => {
    expect(listOrphanMemberIds({}, new Set(['m1']))).toEqual([]);
  });
});

describe('selectUnwarnedMemberIds', () => {
  it('keeps the orphans nobody has been told about', () => {
    expect(selectUnwarnedMemberIds(['mGhost', 'mOther'], new Set(['mGhost']))).toEqual(['mOther']);
  });

  it('drops every orphan once they have all been reported', () => {
    expect(selectUnwarnedMemberIds(['mGhost'], new Set(['mGhost']))).toEqual([]);
  });

  it('leaves an empty list empty', () => {
    expect(selectUnwarnedMemberIds([], new Set())).toEqual([]);
  });
});

describe('formatSetlistOrder', () => {
  const songsById = {
    s1: {
      id: 's1',
      title: 'Wagon Wheel',
      sourceTracks: [],
      artist: 'Old Crow',
      defaultLineup: {},
      tonalityStart: 'A',
    },
    s2: {
      id: 's2',
      title: 'Ramble',
      sourceTracks: [],
      artist: 'The Band',
      defaultLineup: {},
      tonalityStart: 'C',
      tonalityEnd: 'G',
    },
    s3: {
      id: 's3',
      title: 'Untuned',
      sourceTracks: [],
      artist: 'Nobody',
      defaultLineup: {},
      tonalityStart: null,
    },
  };

  it('returns an empty string for an empty setlist', () => {
    expect(formatSetlistOrder([], songsById)).toBe('');
  });

  it('numbers each entry and appends the song tonality label', () => {
    expect(
      formatSetlistOrder(
        [
          { songId: 's1', keyOverride: null },
          { songId: 's2', keyOverride: null },
        ],
        songsById,
      ),
    ).toBe('1. Wagon Wheel — Old Crow (A)\n2. Ramble — The Band (C → G)');
  });

  it('prefers the entry key override over the song tonality', () => {
    expect(formatSetlistOrder([{ songId: 's1', keyOverride: 'D' }], songsById)).toBe(
      '1. Wagon Wheel — Old Crow (D)',
    );
  });

  it('omits the key suffix when neither override nor tonality is set', () => {
    expect(formatSetlistOrder([{ songId: 's3', keyOverride: null }], songsById)).toBe(
      '1. Untuned — Nobody',
    );
  });

  it('omits the key suffix when the override is an empty string', () => {
    expect(formatSetlistOrder([{ songId: 's3', keyOverride: '' }], songsById)).toBe(
      '1. Untuned — Nobody',
    );
  });

  it('leaves out a song it does not know, and keeps the places of the others', () => {
    expect(
      formatSetlistOrder(
        [
          { songId: 'gone', keyOverride: null },
          { songId: 's3', keyOverride: null },
        ],
        songsById,
      ),
    ).toBe('2. Untuned — Nobody');
  });

  it('has nothing to copy while the songs are unread', () => {
    expect(formatSetlistOrder([{ songId: 's3', keyOverride: null }], undefined)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('restrictToVerticalAxis', () => {
  it('drops the horizontal travel and keeps the vertical one', () => {
    expect(restrictToVerticalAxis({ transform: { x: 120, y: -40, scaleX: 1, scaleY: 1 } })).toEqual(
      {
        x: 0,
        y: -40,
        scaleX: 1,
        scaleY: 1,
      },
    );
  });

  it('leaves a drag that never went sideways alone', () => {
    expect(restrictToVerticalAxis({ transform: { x: 0, y: 88, scaleX: 1, scaleY: 1 } })).toEqual({
      x: 0,
      y: 88,
      scaleX: 1,
      scaleY: 1,
    });
  });
});

describe('toEntrySheetSong', () => {
  it('hands the entry sheet the song with every missing value read as none', () => {
    const sourceTracks = [{ deezerTrackId: '1', deezerAlbumId: '11', title: 'Thunderstruck' }];
    const charts = [{ kind: 'pdf' as const, s3Key: 'a.pdf', instrumentIds: [], label: null }];
    expect(
      toEntrySheetSong({
        title: 'Creep',
        sourceTracks,
        artist: 'Radiohead',
        defaultLineup: {},
        charts,
      }),
    ).toEqual({
      title: 'Creep',
      sourceTracks,
      artist: 'Radiohead',
      deezerAlbumId: null,
      durationSeconds: null,
      baseEnergy: null,
      defaultLineup: {},
      charts,
    });
  });
});
