import { describe, expect, it } from 'vitest';
import {
  buildPracticePath,
  buildSetlistPreview,
  findSelectedTake,
  groupTakesBySong,
  isPreparedConcertPickerShown,
  isSessionPillRowCrowded,
  isSessionPillRowEmpty,
  listPreparableConcerts,
  listSessionViews,
  type PreviewEntry,
  type PreviewSong,
  readSessionView,
  selectPillLabel,
  selectSessionPills,
  toggleTakeSelection,
} from './session-page.core';

function song(id: string, overrides: Partial<PreviewSong> = {}): PreviewSong {
  return {
    id,
    title: `Title ${id}`,
    sourceTracks: [],
    artist: 'Artist',
    deezerAlbumId: null,
    durationSeconds: 180,
    defaultLineup: { 'member-1': ['bass'] },
    ...overrides,
  };
}

function entry(id: string, songId: string, position: number): PreviewEntry {
  return { id, songId, position, lineupOverride: null };
}

const SOURCE_TRACKS = [{ deezerTrackId: '1', deezerAlbumId: '11', title: 'Thunderstruck' }];

const SONGS_BY_ID: Readonly<Record<string, PreviewSong>> = {
  'song-a': song('song-a', { deezerAlbumId: '42', sourceTracks: SOURCE_TRACKS }),
  'song-b': song('song-b', { defaultLineup: {}, durationSeconds: null }),
  'song-c': song('song-c'),
  'song-d': song('song-d'),
};

// @FollowsBlueprint test-pure-unit
describe('listSessionViews', () => {
  it('offers the details view to a concert or to a practice with a concert to prepare', () => {
    expect(listSessionViews({ isConcert: false, isPractice: false, isPickerShown: true })).toEqual([
      'setlist',
      'tasks',
      'takes',
      'details',
    ]);
    expect(listSessionViews({ isConcert: false, isPractice: false, isPickerShown: false })).toEqual(
      ['setlist', 'tasks', 'takes'],
    );
  });

  it('adds the public page and sign-ups views to a concert only, after its details', () => {
    expect(listSessionViews({ isConcert: true, isPractice: false, isPickerShown: false })).toEqual([
      'setlist',
      'tasks',
      'takes',
      'details',
      'public',
      'registrations',
    ]);
    expect(
      readSessionView(
        'public',
        listSessionViews({ isConcert: false, isPractice: true, isPickerShown: true }),
      ),
    ).toBe('songs');
  });

  it('opens a practice on its songs instead of a setlist', () => {
    expect(listSessionViews({ isConcert: false, isPractice: true, isPickerShown: true })).toEqual([
      'songs',
      'tasks',
      'takes',
      'details',
    ]);
  });
});

describe('readSessionView', () => {
  it('reads an offered view from the address', () => {
    expect(
      readSessionView(
        'takes',
        listSessionViews({ isConcert: false, isPractice: false, isPickerShown: false }),
      ),
    ).toBe('takes');
    expect(
      readSessionView(
        'details',
        listSessionViews({ isConcert: false, isPractice: false, isPickerShown: true }),
      ),
    ).toBe('details');
  });

  it('falls back to the setlist for a view not offered, unknown or absent', () => {
    expect(
      readSessionView(
        'details',
        listSessionViews({ isConcert: false, isPractice: false, isPickerShown: false }),
      ),
    ).toBe('setlist');
    expect(
      readSessionView(
        'lineup',
        listSessionViews({ isConcert: false, isPractice: false, isPickerShown: true }),
      ),
    ).toBe('setlist');
    expect(
      readSessionView(
        null,
        listSessionViews({ isConcert: false, isPractice: false, isPickerShown: true }),
      ),
    ).toBe('setlist');
  });

  it('falls back to the first view offered, and to the setlist when none is', () => {
    expect(
      readSessionView(
        null,
        listSessionViews({ isConcert: false, isPractice: true, isPickerShown: false }),
      ),
    ).toBe('songs');
    expect(readSessionView('setlist', [])).toBe('setlist');
  });
});

describe('buildSetlistPreview', () => {
  it('shows the first three songs in their order, with the count and the total time', () => {
    const preview = buildSetlistPreview(
      [
        entry('entry-d', 'song-d', 4),
        entry('entry-b', 'song-b', 2),
        entry('entry-a', 'song-a', 1),
        entry('entry-c', 'song-c', 3),
      ],
      SONGS_BY_ID,
    );
    expect(preview.songCount).toBe(4);
    expect(preview.totalSeconds).toBe(540);
    expect(preview.rows.map((row) => row.entryId)).toEqual(['entry-a', 'entry-b', 'entry-c']);
    expect(preview.rows[0]).toEqual({
      entryId: 'entry-a',
      songId: 'song-a',
      title: 'Title song-a',
      deezerAlbumId: '42',
      sourceTracks: SOURCE_TRACKS,
      lineup: { 'member-1': ['bass'] },
    });
  });

  it('empties the lineup of a song nobody plays, and reads tonight’s lineup before the song’s', () => {
    const preview = buildSetlistPreview(
      [
        entry('entry-b', 'song-b', 1),
        { ...entry('entry-a', 'song-a', 2), lineupOverride: { 'member-1': [] } },
      ],
      SONGS_BY_ID,
    );
    expect(preview.rows.map((row) => row.lineup)).toEqual([{}, {}]);
  });

  it('holds no total for an empty setlist, and an empty title for a song not loaded yet', () => {
    expect(buildSetlistPreview([], SONGS_BY_ID)).toEqual({
      songCount: 0,
      totalSeconds: null,
      rows: [],
    });
    expect(buildSetlistPreview([entry('entry-x', 'song-x', 1)], {}).rows[0]).toMatchObject({
      title: '',
      deezerAlbumId: null,
      sourceTracks: [],
      lineup: {},
    });
  });
});

describe('groupTakesBySong', () => {
  it('groups the takes under their song, the song with the newest take first', () => {
    const takes = [
      { id: 't3', songId: 'song-b' },
      { id: 't2', songId: 'song-a' },
      { id: 't1', songId: 'song-b' },
    ];
    expect(groupTakesBySong(takes, (songId) => `Title ${songId}`)).toEqual([
      { songId: 'song-b', songTitle: 'Title song-b', takes: [takes[0], takes[2]] },
      { songId: 'song-a', songTitle: 'Title song-a', takes: [takes[1]] },
    ]);
  });
});

describe('findSelectedTake', () => {
  const takes = [
    { id: 't1', songId: 'song-a' },
    { id: 't2', songId: 'song-b' },
  ];

  it('answers the selected take, and none when nothing is selected', () => {
    expect(findSelectedTake(takes, 't2')).toBe(takes[1]);
    expect(findSelectedTake(takes, 't3')).toBeNull();
    expect(findSelectedTake(takes, null)).toBeNull();
  });
});

describe('toggleTakeSelection', () => {
  it('opens a tapped take and closes it on a second tap', () => {
    expect(toggleTakeSelection(null, 't1')).toBe('t1');
    expect(toggleTakeSelection('t2', 't1')).toBe('t1');
    expect(toggleTakeSelection('t1', 't1')).toBeNull();
  });
});

describe('isPreparedConcertPickerShown', () => {
  const now = new Date('2026-10-28T10:00:00.000Z');

  it('shows the picker on a practice to come, today included', () => {
    expect(
      isPreparedConcertPickerShown({
        sessionDate: '2026-10-28T19:00:00.000Z',
        preparedConcertId: null,
        now,
      }),
    ).toBe(true);
  });

  it('hides it on a past practice that prepared no concert, and keeps it when one was named', () => {
    const past = { sessionDate: '2026-10-20T19:00:00.000Z', now };
    expect(isPreparedConcertPickerShown({ ...past, preparedConcertId: null })).toBe(false);
    expect(isPreparedConcertPickerShown({ ...past, preparedConcertId: 'concert-1' })).toBe(true);
  });
});

describe('listPreparableConcerts', () => {
  const now = new Date('2026-10-28T10:00:00.000Z').getTime();
  const over = { id: 'over', kind: 'concert', date: '2026-10-01T19:00:00.000Z' };
  const prepared = { id: 'prepared', kind: 'concert', date: '2026-10-20T19:00:00.000Z' };
  const upcoming = { id: 'upcoming', kind: 'concert', date: '2026-11-20T19:00:00.000Z' };

  it('offers the concerts to come, and the one already prepared even once it is over', () => {
    const sessions = [over, prepared, upcoming];
    expect(listPreparableConcerts(sessions, 'prepared', now)).toEqual([prepared, upcoming]);
    expect(listPreparableConcerts(sessions, null, now)).toEqual([upcoming]);
  });
});

describe('selectSessionPills', () => {
  it('offers nothing while the setlists load', () => {
    expect(
      selectSessionPills({
        view: 'setlist',
        isLoading: true,
        isPractice: false,
        sessionId: 's',
        firstSetlistId: null,
        isPracticeModeOffered: false,
        practiceSongCount: 0,
      }),
    ).toEqual({
      practicePath: null,
      setlistPath: null,
      setlistVariant: 'primary',
      setlistLabelKey: 'home.openSetlist',
      isAddSetlistShown: false,
      isAddAnotherSetlistShown: false,
      chooseSongsVariant: null,
      isOrderSongsShown: false,
    });
  });

  it('offers Add songs while the session has no setlist', () => {
    expect(
      selectSessionPills({
        view: 'setlist',
        isLoading: false,
        isPractice: false,
        sessionId: 's',
        firstSetlistId: null,
        isPracticeModeOffered: false,
        practiceSongCount: 0,
      }),
    ).toEqual({
      practicePath: null,
      setlistPath: null,
      setlistVariant: 'primary',
      setlistLabelKey: 'home.openSetlist',
      isAddSetlistShown: true,
      isAddAnotherSetlistShown: false,
      chooseSongsVariant: null,
      isOrderSongsShown: false,
    });
  });

  it('opens the setlist on any other day', () => {
    expect(
      selectSessionPills({
        view: 'setlist',
        isLoading: false,
        isPractice: false,
        sessionId: 's',
        firstSetlistId: 'set-1',
        isPracticeModeOffered: false,
        practiceSongCount: 0,
      }),
    ).toEqual({
      practicePath: null,
      setlistPath: '/setlists/set-1',
      setlistVariant: 'primary',
      setlistLabelKey: 'home.openSetlist',
      isAddSetlistShown: false,
      isAddAnotherSetlistShown: true,
      chooseSongsVariant: null,
      isOrderSongsShown: false,
    });
  });

  it('starts the practice on its day, with the setlist beside it under a short label', () => {
    expect(
      selectSessionPills({
        view: 'setlist',
        isLoading: false,
        isPractice: false,
        sessionId: 's',
        firstSetlistId: 'set-1',
        isPracticeModeOffered: true,
        practiceSongCount: 0,
      }),
    ).toEqual({
      practicePath: '/sessions/s/practice',
      setlistPath: '/setlists/set-1',
      setlistVariant: 'secondary',
      setlistLabelKey: 'sessions.setlist',
      isAddSetlistShown: false,
      isAddAnotherSetlistShown: true,
      chooseSongsVariant: null,
      isOrderSongsShown: false,
    });
  });
});

describe('selectSessionPills on the day of a concert', () => {
  it('starts nothing on any tab while the concert has no setlist to play', () => {
    for (const view of ['setlist', 'tasks'] as const) {
      expect(
        selectSessionPills({
          view,
          isLoading: false,
          isPractice: false,
          sessionId: 's',
          firstSetlistId: null,
          isPracticeModeOffered: true,
          practiceSongCount: 0,
        }).practicePath,
      ).toBeNull();
    }
  });
});

describe('selectSessionPills on another tab of a concert', () => {
  it('offers no setlist action away from the Setlist tab', () => {
    for (const firstSetlistId of [null, 'set-1']) {
      expect(
        selectSessionPills({
          view: 'takes',
          isLoading: false,
          isPractice: false,
          sessionId: 's',
          firstSetlistId,
          isPracticeModeOffered: false,
          practiceSongCount: 0,
        }),
      ).toMatchObject({
        setlistPath: null,
        isAddSetlistShown: false,
        isAddAnotherSetlistShown: false,
      });
    }
  });
});

describe('selectSessionPills on a practice', () => {
  const practice = {
    isLoading: false,
    isPractice: true,
    sessionId: 's',
    firstSetlistId: 'set-1',
    practiceSongCount: 2,
    view: 'songs',
  } as const;

  it('offers Choose songs as the one primary action, and never the setlist', () => {
    expect(selectSessionPills({ ...practice, isPracticeModeOffered: false })).toEqual({
      practicePath: null,
      setlistPath: null,
      setlistVariant: 'primary',
      setlistLabelKey: 'home.openSetlist',
      isAddSetlistShown: false,
      isAddAnotherSetlistShown: false,
      chooseSongsVariant: 'primary',
      isOrderSongsShown: true,
    });
  });

  it('starts the practice on its day, with Choose songs beside it', () => {
    expect(selectSessionPills({ ...practice, isPracticeModeOffered: true })).toEqual({
      practicePath: '/sessions/s/practice',
      setlistPath: null,
      setlistVariant: 'primary',
      setlistLabelKey: 'home.openSetlist',
      isAddSetlistShown: false,
      isAddAnotherSetlistShown: false,
      chooseSongsVariant: 'secondary',
      isOrderSongsShown: true,
    });
  });

  it('offers nothing while the songs load', () => {
    expect(
      selectSessionPills({ ...practice, isLoading: true, isPracticeModeOffered: true })
        .chooseSongsVariant,
    ).toBe(null);
  });

  it('offers Choose songs on the Songs tab only', () => {
    for (const isPracticeModeOffered of [false, true]) {
      for (const view of ['tasks', 'takes', 'details'] as const) {
        expect(
          selectSessionPills({ ...practice, view, isPracticeModeOffered }).chooseSongsVariant,
        ).toBe(null);
      }
    }
    expect(selectSessionPills({ ...practice, isPracticeModeOffered: true }).practicePath).toBe(
      '/sessions/s/practice',
    );
    expect(
      selectSessionPills({ ...practice, view: 'takes', isPracticeModeOffered: true }).practicePath,
    ).toBe('/sessions/s/practice');
  });
  it('offers Order songs on the Songs tab once the practice holds two songs', () => {
    for (const isPracticeModeOffered of [false, true]) {
      const offered = { ...practice, isPracticeModeOffered };
      expect(selectSessionPills({ ...offered, practiceSongCount: 1 }).isOrderSongsShown).toBe(
        false,
      );
      expect(selectSessionPills(offered).isOrderSongsShown).toBe(true);
      expect(selectSessionPills({ ...offered, view: 'tasks' }).isOrderSongsShown).toBe(false);
      expect(selectSessionPills({ ...offered, isLoading: true }).isOrderSongsShown).toBe(false);
    }
  });
});

describe('isSessionPillRowCrowded', () => {
  const practice = {
    isLoading: false,
    isPractice: true,
    sessionId: 's',
    firstSetlistId: 'set-1',
    practiceSongCount: 2,
    view: 'songs',
    isPracticeModeOffered: true,
  } as const;

  it('crowds the row once Start the practice stands beside Order songs and Choose songs', () => {
    expect(isSessionPillRowCrowded(selectSessionPills(practice))).toBe(true);
  });

  it('leaves a row of two actions uncrowded', () => {
    expect(isSessionPillRowCrowded(selectSessionPills({ ...practice, practiceSongCount: 1 }))).toBe(
      false,
    );
    expect(
      isSessionPillRowCrowded(selectSessionPills({ ...practice, isPracticeModeOffered: false })),
    ).toBe(false);
  });

  it('crowds a day-of row that also offers another setlist', () => {
    const onSetlist = { ...practice, isPractice: false, view: 'setlist' } as const;
    expect(isSessionPillRowCrowded(selectSessionPills(onSetlist))).toBe(true);
  });

  it('counts every action the row can show', () => {
    expect(
      isSessionPillRowCrowded({
        practicePath: null,
        setlistPath: '/setlists/set-1',
        setlistVariant: 'secondary',
        setlistLabelKey: 'sessions.setlist',
        isAddSetlistShown: true,
        isAddAnotherSetlistShown: false,
        chooseSongsVariant: null,
        isOrderSongsShown: false,
      }),
    ).toBe(false);
    expect(
      isSessionPillRowCrowded({
        practicePath: null,
        setlistPath: '/setlists/set-1',
        setlistVariant: 'secondary',
        setlistLabelKey: 'sessions.setlist',
        isAddSetlistShown: true,
        isAddAnotherSetlistShown: false,
        chooseSongsVariant: 'secondary',
        isOrderSongsShown: false,
      }),
    ).toBe(true);
  });
});

describe('isSessionPillRowEmpty', () => {
  const onTasks = {
    view: 'tasks',
    isLoading: false,
    isPractice: false,
    sessionId: 's',
    firstSetlistId: 'set-1',
    practiceSongCount: 0,
  } as const;

  it('empties the row when the tab offers no action', () => {
    expect(
      isSessionPillRowEmpty(selectSessionPills({ ...onTasks, isPracticeModeOffered: false })),
    ).toBe(true);
  });

  it('keeps the row for a single action', () => {
    expect(
      isSessionPillRowEmpty(selectSessionPills({ ...onTasks, isPracticeModeOffered: true })),
    ).toBe(false);
  });
});

describe('buildPracticePath', () => {
  it('nests practice mode under its session', () => {
    expect(buildPracticePath('abc')).toBe('/sessions/abc/practice');
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectPillLabel', () => {
  it.each([
    ['primary', true, 'always'],
    ['primary', false, 'always'],
    ['secondary', true, 'icon-only'],
    ['secondary', false, 'wide-only'],
  ] as const)('labels a %s action, in a row crowded %s, %s', (variant, isCrowded, label) => {
    expect(selectPillLabel(variant, isCrowded)).toBe(label);
  });
});
