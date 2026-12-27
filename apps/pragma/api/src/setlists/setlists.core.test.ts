import { describe, expect, it } from 'vitest';
import {
  buildSetlistSummaries,
  isSetlistRenamable,
  placeSetlistsInSessions,
  projectSetlist,
  resolveSetlistKind,
  selectAudienceChoiceSetlistId,
  selectNextLinkPosition,
  tallySongsPerSetlist,
} from './setlists.core';

describe('selectAudienceChoiceSetlistId', () => {
  it('names the audience-choice setlist after its concert, so the key allows one per concert', () => {
    const concertId = '33333333-3333-4333-8333-333333333333';
    expect(selectAudienceChoiceSetlistId(concertId)).toBe(concertId);
  });
});

describe('selectNextLinkPosition', () => {
  it('puts the first setlist of a session at zero', () => {
    expect(selectNextLinkPosition(null)).toBe(0);
  });

  it('puts the next one past the highest already taken', () => {
    expect(selectNextLinkPosition(2)).toBe(3);
  });
});

describe('tallySongsPerSetlist', () => {
  it('counts the rows of each setlist and keeps their songs in row order', () => {
    expect(
      tallySongsPerSetlist(
        ['a', 'b'],
        [
          { setlistId: 'a', songId: 'song-1' },
          { setlistId: 'b', songId: 'song-2' },
          { setlistId: 'a', songId: 'song-3' },
        ],
      ),
    ).toEqual([
      { setlistId: 'a', songCount: 2, songIds: ['song-1', 'song-3'] },
      { setlistId: 'b', songCount: 1, songIds: ['song-2'] },
    ]);
  });

  it('answers zero for a setlist holding no song', () => {
    expect(tallySongsPerSetlist(['empty'], [])).toEqual([
      { setlistId: 'empty', songCount: 0, songIds: [] },
    ]);
  });

  it('ignores a row belonging to a setlist not asked for', () => {
    expect(tallySongsPerSetlist(['a'], [{ setlistId: 'other', songId: 'song-1' }])).toEqual([
      { setlistId: 'a', songCount: 0, songIds: [] },
    ]);
  });

  it('keeps the order asked for', () => {
    expect(tallySongsPerSetlist(['b', 'a'], []).map((count) => count.setlistId)).toEqual([
      'b',
      'a',
    ]);
  });
});

const EXPORTED_PLAYLIST = {
  id: 'playlist-1',
  accountId: 'account-1',
  exportedAt: '2026-12-26T10:00:00.000Z',
};

describe('projectSetlist', () => {
  const STORED = {
    id: 'a',
    name: 'Set 1',
    kind: 'manual',
    status: 'locked',
    targetSongCount: 12,
    spotifyPlaylistId: 'playlist-1',
    spotifyPlaylistAccountId: 'account-1',
    spotifyPlaylistExportedAt: new Date('2026-12-26T10:00:00.000Z'),
  };

  it('answers the stored columns in their order, then the playlist they describe', () => {
    expect(JSON.stringify(projectSetlist(STORED))).toBe(
      JSON.stringify({
        id: 'a',
        name: 'Set 1',
        kind: 'manual',
        status: 'locked',
        targetSongCount: 12,
        spotifyPlaylist: EXPORTED_PLAYLIST,
      }),
    );
  });

  it('answers no playlist for a setlist never exported', () => {
    const neverExported = {
      ...STORED,
      spotifyPlaylistId: null,
      spotifyPlaylistAccountId: null,
      spotifyPlaylistExportedAt: null,
    };
    expect(projectSetlist(neverExported).spotifyPlaylist).toBeNull();
  });
});

describe('buildSetlistSummaries', () => {
  it('carries the song count and the sessions of each setlist', () => {
    expect(
      buildSetlistSummaries(
        [
          {
            id: 'a',
            name: 'Set 1',
            kind: 'manual' as const,
            status: 'voting',
            spotifyPlaylist: EXPORTED_PLAYLIST,
          },
          {
            id: 'b',
            name: 'Set 2',
            kind: 'audience_choice' as const,
            status: 'locked',
            spotifyPlaylist: null,
          },
        ],
        [
          { setlistId: 'a', songCount: 3, songIds: ['s1', 's2', 's1'] },
          { setlistId: 'b', songCount: 0, songIds: [] },
        ],
        [
          { setlistId: 'a', sessionId: 'concert-1' },
          { setlistId: 'a', sessionId: 'practice-1' },
        ],
      ),
    ).toEqual([
      {
        id: 'a',
        name: 'Set 1',
        kind: 'manual',
        status: 'voting',
        songCount: 3,
        songIds: ['s1', 's2', 's1'],
        sessionIds: ['concert-1', 'practice-1'],
        spotifyPlaylist: EXPORTED_PLAYLIST,
      },
      {
        id: 'b',
        name: 'Set 2',
        kind: 'audience_choice',
        status: 'locked',
        songCount: 0,
        songIds: [],
        sessionIds: [],
        spotifyPlaylist: null,
      },
    ]);
  });

  it('reads a setlist with no counted row as empty', () => {
    expect(
      buildSetlistSummaries(
        [{ id: 'a', name: '', kind: 'manual', status: 'locked', spotifyPlaylist: null }],
        [],
        [],
      ),
    ).toEqual([
      {
        id: 'a',
        name: '',
        kind: 'manual',
        status: 'locked',
        songCount: 0,
        songIds: [],
        sessionIds: [],
        spotifyPlaylist: null,
      },
    ]);
  });

  it('ignores a link pointing at a setlist outside the list', () => {
    expect(
      buildSetlistSummaries(
        [{ id: 'a', name: '', kind: 'manual', status: 'locked', spotifyPlaylist: null }],
        [],
        [{ setlistId: 'z', sessionId: 's' }],
      ),
    ).toEqual([
      {
        id: 'a',
        name: '',
        kind: 'manual',
        status: 'locked',
        songCount: 0,
        songIds: [],
        sessionIds: [],
        spotifyPlaylist: null,
      },
    ]);
  });
});

describe('placeSetlistsInSessions', () => {
  const [summary] = buildSetlistSummaries(
    [{ id: 'a', name: 'Set 1', kind: 'manual', status: 'voting', spotifyPlaylist: null }],
    [],
    [],
  );
  const summaries = summary === undefined ? [] : [summary];

  it('adds the target and the place in each session of that setlist only', () => {
    expect(
      placeSetlistsInSessions(
        summaries,
        [{ id: 'a', targetSongCount: 8 }],
        [
          { setlistId: 'a', sessionId: 'concert-1', position: 1 },
          { setlistId: 'z', sessionId: 'concert-1', position: 0 },
        ],
      ),
    ).toEqual([
      {
        ...summary,
        targetSongCount: 8,
        sessionPlaces: [{ sessionId: 'concert-1', position: 1 }],
      },
    ]);
  });

  it('reads a setlist with no target and no session as such', () => {
    expect(placeSetlistsInSessions(summaries, [], [])).toEqual([
      { ...summary, targetSongCount: null, sessionPlaces: [] },
    ]);
  });
});

describe('resolveSetlistKind', () => {
  it('reads the audience-choice kind back as itself', () => {
    expect(resolveSetlistKind('audience_choice')).toBe('audience_choice');
  });

  it('reads the manual kind back as itself', () => {
    expect(resolveSetlistKind('manual')).toBe('manual');
  });

  it('reads a row written before the column existed as manual', () => {
    expect(resolveSetlistKind(null)).toBe('manual');
  });

  it('reads a value nobody writes as manual rather than propagating it', () => {
    expect(resolveSetlistKind('encore')).toBe('manual');
  });
});

describe('isSetlistRenamable', () => {
  it('lets the band rename a setlist they wrote', () => {
    expect(isSetlistRenamable('manual')).toBe(true);
  });

  it('refuses to rename the audience-choice setlist', () => {
    expect(isSetlistRenamable('audience_choice')).toBe(false);
  });
});
