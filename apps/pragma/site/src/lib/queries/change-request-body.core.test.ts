import { describe, expect, it } from 'vitest';
import type { ChangeToSend } from '../band/change-runner.setup';
import {
  describeSessionBody,
  describeSongBody,
  readSubject,
  selectHolding,
  selectPassage,
  selectSourceTracks,
} from './change-request-body.core';

const TASK = { id: 'task-1', title: 'Strings' };

function changeOf(type: 'insert' | 'update' | 'delete'): ChangeToSend {
  const mutation = {
    collection: 'tasks',
    type,
    key: TASK.id,
    original: TASK,
    modified: { ...TASK, title: 'New strings' },
    changes: { title: 'New strings' },
  } as const;
  return { mutations: [mutation], input: undefined, options: { headers: {} } };
}

// @FollowsBlueprint test-pure-unit
describe('readSubject', () => {
  it('reads the row as it is after the change, or as it was before a deletion', () => {
    expect(readSubject(changeOf('update'), 'tasks')).toMatchObject({
      id: 'task-1',
      row: { title: 'New strings' },
      changes: { title: 'New strings' },
    });
    expect(readSubject(changeOf('delete'), 'tasks').row).toMatchObject({ title: 'Strings' });
  });

  it('refuses a change that holds no row of the list', () => {
    expect(() => readSubject(changeOf('update'), 'songs')).toThrow('holds no row');
    expect(() => readSubject({ ...changeOf('update'), mutations: [] }, 'tasks')).toThrow(
      'holds no row',
    );
  });

  it('refuses a deletion that kept nothing of its row', () => {
    const [deletion] = changeOf('delete').mutations;
    if (deletion === undefined) throw new Error('the change holds no row');
    const emptied = { ...changeOf('delete'), mutations: [{ ...deletion, original: {} }] };
    expect(() => readSubject(emptied, 'tasks')).toThrow('holds no row');
  });
});

describe('describeSessionBody', () => {
  const session = {
    id: 'session-1',
    date: '2026-12-26T19:00:00.000Z',
    preparedConcertId: null,
    venue: null,
    capacity: null,
    friendsCountPerMember: null,
  };

  it('fills what a concert leaves out', () => {
    expect(describeSessionBody({ ...session, kind: 'concert' }, undefined)).toEqual({
      id: 'session-1',
      kind: 'concert',
      date: session.date,
      venue: '',
      capacity: 0,
      friendsCountPerMember: {},
    });
  });

  it('says where a practice came from', () => {
    expect(
      describeSessionBody({ ...session, kind: 'practice' }, { origin: 'free_slot' }),
    ).toMatchObject({ kind: 'practice', preparedConcertId: null, origin: 'free_slot' });
  });
});

describe('selectHolding', () => {
  const row = {
    id: 'gear-1',
    sessionId: 'session-1',
    label: 'Amp',
    status: 'have',
    memberId: 'ada',
    position: 0,
    isInstalled: false,
    stageObject: null,
    model: null,
    note: null,
    placement: null,
  } as const;

  it('sends the state and its member together, once either changed', () => {
    const holding = { status: 'have', memberId: 'ada' };
    expect(selectHolding({ id: 'gear-1', row, changes: { memberId: 'ada' } })).toEqual(holding);
    expect(selectHolding({ id: 'gear-1', row, changes: { status: 'have' } })).toEqual(holding);
    expect(selectHolding({ id: 'gear-1', row, changes: { label: 'Amp' } })).toEqual({});
  });
});

describe('selectPassage', () => {
  const row = {
    id: 'insp-1',
    youtubeVideoId: 'dQw4w9WgXcQ',
    title: 'Naima',
    artist: '',
    deezerTrackId: null,
    deezerAlbumId: null,
    startSeconds: 52,
    endSeconds: 64,
    note: '',
    authorMemberId: null,
    authorName: null,
    createdAt: '2026-11-13T10:00:00.000Z',
    sketchCount: 0,
  };

  it('sends the start and the end together, once either changed', () => {
    const passage = { startSeconds: 52, endSeconds: 64 };
    expect(selectPassage({ id: 'insp-1', row, changes: { startSeconds: 52 } })).toEqual(passage);
    expect(selectPassage({ id: 'insp-1', row, changes: { endSeconds: 64 } })).toEqual(passage);
    expect(selectPassage({ id: 'insp-1', row, changes: { note: 'the bass' } })).toEqual({});
  });
});

describe('the source tracks a song change sends', () => {
  const sent = {
    deezerTrackId: '92719900',
    deezerAlbumId: '9410086',
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds: 292,
    isrcs: ['AUAP09000014'],
  };
  const drawn = { ...sent, spotifyTrackId: 'track-1', spotifyCheckedAt: '2026-12-26T10:00:00Z' };
  const song = { id: 'song-1', title: 'Pragma Struck', defaultLineup: {}, sourceTracks: [drawn] };

  function songChange(
    modified: Record<string, unknown>,
    changes: Record<string, unknown>,
  ): ChangeToSend {
    const mutation = {
      collection: 'songs',
      type: 'update',
      key: 'song-1',
      original: song,
      modified,
      changes,
    } as const;
    return { mutations: [mutation], input: undefined, options: { headers: {} } };
  }

  it('creates a song with its source tracks, without the answers of Spotify', () => {
    const body = describeSongBody(readSubject(songChange(song, song), 'songs'));
    expect(body).toMatchObject({ id: 'song-1', title: 'Pragma Struck', defaultLineup: {} });
    expect(body.sourceTracks).toStrictEqual([sent]);
  });

  it('creates with none a song an earlier version drew before songs had them', () => {
    const { sourceTracks: _none, ...earlier } = song;
    const body = describeSongBody(readSubject(songChange(earlier, earlier), 'songs'));
    expect(body.sourceTracks).toStrictEqual([]);
  });

  it('sends the changed source tracks of a song, and nothing of them when they did not change', () => {
    const reordered = readSubject(songChange(song, { sourceTracks: [drawn] }), 'songs');
    expect(selectSourceTracks(reordered)).toStrictEqual({ sourceTracks: [sent] });
    const renamed = readSubject(songChange(song, { title: 'Struck' }), 'songs');
    expect(selectSourceTracks(renamed)).toStrictEqual({});
  });

  it('leaves to the server a list it cannot read', () => {
    const unreadable = readSubject(songChange(song, { sourceTracks: 'none' }), 'songs');
    expect(selectSourceTracks(unreadable)).toStrictEqual({});
  });
});
