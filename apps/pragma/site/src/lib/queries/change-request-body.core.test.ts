import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { fillFieldsAddedSince } from '../band/band-lists.core';
import type { ChangeToSend } from '../band/change-runner.setup';
import { describeMutations, forgetWhatWasSeen } from '../band/refused-changes.core';
import { fillStoredChange } from '../band/waiting-changes.core';
import {
  describeSessionBody,
  describeSongBody,
  namePosterSeen,
  nameValueSeen,
  nameWhatWasSeen,
  readSubject,
  selectHolding,
  selectPassage,
  selectSongBody,
  selectSongChanges,
  selectSourceTracks,
} from './change-request-body.core';

const TASK = { id: 'task-1', title: 'Strings' };
const REQUEST_MODULES = import.meta.glob(['./*-change-requests.queries.ts']);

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
describe('what the author of a change saw', () => {
  const sent = { original: { title: 'Strings', notes: 'Nickel', dueDate: null } };

  it('names each field a body sends as its author saw it, and no other', () => {
    expect(nameWhatWasSeen(sent, { title: 'Picks', dueDate: '2099-03-01' })).toEqual({
      title: 'Picks',
      dueDate: '2099-03-01',
      seen: { title: 'Strings', dueDate: null },
    });
  });

  it('names nothing seen of a field the row did not hold yet', () => {
    expect(nameWhatWasSeen({ original: {} }, { title: 'Picks' })).toEqual({
      title: 'Picks',
      seen: {},
    });
  });

  it('names one value as its author saw it, and none when the row did not exist', () => {
    expect(nameValueSeen(sent, 'title')).toEqual({ seen: { title: 'Strings' } });
    expect(nameValueSeen(sent, 'dueDate')).toEqual({ seen: { dueDate: null } });
    expect(nameValueSeen({ original: {} }, 'score')).toEqual({ seen: { score: null } });
  });
});

describe('the poster the author of a change saw', () => {
  it('is the key the phone holds, or no poster', () => {
    const held = { posterS3Key: 'poster/concert-1/a.png', posterUrl: 'https://cdn.example/a' };
    expect(namePosterSeen(held)).toEqual({ seen: { posterS3Key: 'poster/concert-1/a.png' } });
    expect(namePosterSeen({ posterS3Key: null, posterUrl: null })).toEqual({
      seen: { posterS3Key: null },
    });
  });

  it('is unknown for a concert the phone holds nothing of, and for a poster kept before its key was', () => {
    expect(namePosterSeen(undefined)).toEqual({});
    expect(namePosterSeen({ posterS3Key: null, posterUrl: 'https://cdn.example/a' })).toEqual({});
    expect(namePosterSeen({ posterS3Key: 'poster/concert-1/a.png', posterUrl: null })).toEqual({});
  });
});

describe('readSubject', () => {
  it('reads the row as it is after the change, or as it was before a deletion', () => {
    expect(readSubject(changeOf('update'), 'tasks')).toMatchObject({
      id: 'task-1',
      row: { title: 'New strings' },
      changes: { title: 'New strings' },
    });
    expect(readSubject(changeOf('delete'), 'tasks').row).toMatchObject({ title: 'Strings' });
  });

  it('reads the row its author saw when the change was made', () => {
    expect(readSubject(changeOf('update'), 'tasks').original).toEqual(TASK);
  });

  it('reads the values a form opened on in place of those the phone holds at the press', () => {
    const change = { ...changeOf('update'), input: { seen: { title: 'Old strings' } } };
    const sent = readSubject(change, 'tasks');
    expect(sent.original).toEqual({ ...TASK, title: 'Old strings' });
    expect(sent.row).toEqual({ ...TASK, title: 'New strings' });
  });

  it.each(
    BAND_COLLECTION_NAMES.flatMap((name) => [[name, 'insert'] as const, [name, 'update'] as const]),
  )(
    'sends a row of %s as its %s carried it, whatever a later version adds to draw it',
    (collection, type) => {
      const carried = { id: 'row-1', title: 'Strings' };
      const original = type === 'insert' ? {} : { id: 'row-1', title: 'String' };
      const changes = type === 'insert' ? carried : { title: 'Strings' };
      const drawn = { addedLater: [], ...fillFieldsAddedSince(collection, carried) };
      const mutation = { collection, type, key: 'row-1', original, modified: drawn, changes };
      const change = { mutations: [mutation], input: undefined, options: { headers: {} } };
      expect(JSON.stringify(readSubject(change, collection).row)).toBe(JSON.stringify(carried));
    },
  );

  it('is the one reader of a kept row among the requests, so none sends what was added to draw it', () => {
    const files = Object.keys(REQUEST_MODULES);
    expect(files.length).toBeGreaterThan(1);
    const readers = files.filter((file) =>
      /\b(?:modified|original)\b/.test(readFileSync(new URL(file, import.meta.url), 'utf8')),
    );
    expect(readers).toEqual([]);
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

  it('creates a song an earlier version kept with the body that version sent', () => {
    const { sourceTracks: _none, ...earlier } = song;
    const stored = JSON.stringify({
      mutations: [{ collectionId: 'songs', type: 'insert', modified: earlier, changes: earlier }],
    });
    const { mutations } = JSON.parse(fillStoredChange(stored));
    const kept = describeMutations([
      { ...mutations[0], key: 'song-1', original: {}, collection: { id: 'songs' } },
    ]);
    expect(kept[0]?.modified).toHaveProperty('sourceTracks', []);
    const change = { mutations: kept, input: undefined, options: { headers: {} } };
    const body = describeSongBody(readSubject(change, 'songs'));
    expect(JSON.stringify(body)).toBe(JSON.stringify(earlier));
  });

  it('sends the changed source tracks of a song, and nothing of them when they did not change', () => {
    const reordered = readSubject(songChange(song, { sourceTracks: [drawn] }), 'songs');
    expect(selectSourceTracks(reordered)).toStrictEqual({ sourceTracks: [sent] });
    const renamed = readSubject(songChange(song, { title: 'Struck' }), 'songs');
    expect(selectSourceTracks(renamed)).toStrictEqual({});
  });

  it('leaves to the server a list it cannot read', () => {
    const unreadable = readSubject(songChange(song, { sourceTracks: 'none' }), 'songs');
    expect({ ...unreadable.changes, ...selectSourceTracks(unreadable) }).toStrictEqual({
      sourceTracks: 'none',
    });
  });
});

function sendSongChange(
  original: Record<string, unknown>,
  changes: Record<string, unknown>,
  input: unknown,
): unknown {
  const mutation = {
    collection: 'songs',
    type: 'update',
    key: 'song-1',
    original,
    modified: { ...original, ...changes },
    changes,
  } as const;
  const song = readSubject({ mutations: [mutation], input, options: { headers: {} } }, 'songs');
  const sent: unknown = JSON.parse(JSON.stringify(selectSongChanges(song, input)));
  return sent;
}

describe('the duration a song change sends', () => {
  const [first, second, third] = [200, 292, 108].map((durationSeconds, index) => ({
    deezerTrackId: `deezer-${index}`,
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds,
    isrcs: [],
  }));
  const shorter = [first, second];
  const mashup = {
    id: 'song-1',
    title: 'Mashup',
    durationSeconds: 600,
    sourceTracks: [first, second, third],
  };
  const ownTrack = { ...mashup, durationSeconds: 250, sourceTracks: [] };
  const typed = { ...mashup, durationSeconds: 330 };
  const wasSumSeen = false;
  const wasTypedSeen = true;

  it('leaves the sum to the server when a member who saw no typed duration changes the source tracks', () => {
    const removed = sendSongChange(
      mashup,
      { sourceTracks: shorter, durationSeconds: 492 },
      wasSumSeen,
    );
    const emptied = sendSongChange(mashup, { sourceTracks: [], durationSeconds: null }, wasSumSeen);
    const sourced = sendSongChange(
      ownTrack,
      { sourceTracks: shorter, durationSeconds: 492 },
      wasSumSeen,
    );
    expect(removed).toEqual({ sourceTracks: shorter });
    expect(emptied).toEqual({ sourceTracks: [] });
    expect(sourced).toEqual({ sourceTracks: shorter });
  });

  it('sends the duration a member typed', () => {
    const alone = { durationSeconds: 330 };
    const withTracks = { sourceTracks: shorter, durationSeconds: 330 };
    const withoutTracks = { sourceTracks: [], durationSeconds: 330 };
    const retyped = { durationSeconds: 400 };
    expect(sendSongChange(mashup, alone, wasSumSeen)).toEqual(alone);
    expect(sendSongChange(mashup, withTracks, wasSumSeen)).toEqual(withTracks);
    expect(sendSongChange(mashup, withoutTracks, wasSumSeen)).toEqual(withoutTracks);
    expect(sendSongChange(typed, retyped, wasTypedSeen)).toEqual(retyped);
  });

  it('sends an emptied duration when a member takes a typed one back to the sum', () => {
    const alone = sendSongChange(typed, { durationSeconds: 600 }, wasTypedSeen);
    const withTracks = sendSongChange(
      typed,
      { sourceTracks: shorter, durationSeconds: 492 },
      wasTypedSeen,
    );
    expect(alone).toEqual({ durationSeconds: null });
    expect(withTracks).toEqual({ sourceTracks: shorter, durationSeconds: null });
  });

  it('sends the duration of a song that holds no source track as it is', () => {
    const picked = { durationSeconds: 292 };
    const unknown = { durationSeconds: null };
    const { sourceTracks: _none, ...earlier } = ownTrack;
    expect(sendSongChange(ownTrack, picked, wasSumSeen)).toEqual(picked);
    expect(sendSongChange(ownTrack, unknown, wasSumSeen)).toEqual(unknown);
    expect(sendSongChange(earlier, picked, wasSumSeen)).toEqual(picked);
  });

  it('sends a change an earlier version kept with the sum that version sent', () => {
    const kept = { sourceTracks: shorter, durationSeconds: 492 };
    expect(sendSongChange(mashup, kept, undefined)).toEqual(kept);
  });

  it('says nothing of a duration that did not change, and leaves one beside a list it cannot read', () => {
    const renamed = { title: 'Struck' };
    const unreadable = { sourceTracks: 'none', durationSeconds: 492 };
    expect(sendSongChange(mashup, renamed, wasSumSeen)).toEqual(renamed);
    expect(sendSongChange(mashup, unreadable, wasSumSeen)).toEqual(unreadable);
  });
});

describe('the body a song change sends', () => {
  const track = {
    deezerTrackId: 'deezer-0',
    deezerAlbumId: null,
    title: 'Thunderstruck',
    artist: 'AC/DC',
    durationSeconds: 200,
    isrcs: [],
  };
  const held = { id: 'song-1', title: 'Mashup', artist: 'Volt', durationSeconds: 600 };

  function send(changes: Record<string, unknown>, input: unknown, original = held): unknown {
    const mutation = {
      collection: 'songs',
      type: 'update',
      key: 'song-1',
      original,
      modified: { ...original, ...changes },
      changes,
    } as const;
    const song = readSubject({ mutations: [mutation], input, options: { headers: {} } }, 'songs');
    const sent: unknown = JSON.parse(JSON.stringify(selectSongBody(song, input)));
    return sent;
  }

  it('carries the list and the values its author saw when they saved, whatever the phone held', () => {
    const input = {
      artist: 'Ohm',
      sourceTracks: [track],
      seen: { seen: { artist: 'Amp' }, sourceTracksSeen: ['deezer-9'] },
    };
    expect(send({ artist: 'Ohm', sourceTracks: [track], durationSeconds: 200 }, input)).toEqual({
      artist: 'Ohm',
      sourceTracks: [track],
      sourceTracksSeen: ['deezer-9'],
      seen: { artist: 'Amp' },
    });
  });

  it('sends only the fields the change holds, each with what its author saw', () => {
    const input = {
      title: 'Mashup',
      artist: 'Ohm',
      seen: { seen: { title: 'Mashup', artist: 'Volt' }, sourceTracksSeen: ['deezer-9'] },
    };
    expect(send({ artist: 'Ohm' }, input)).toEqual({ artist: 'Ohm', seen: { artist: 'Volt' } });
  });

  it('sends a change again with the duration it first sent, whatever the tracks sum to now', () => {
    const input = { durationSeconds: 600, seen: { seen: { durationSeconds: 330 } } };
    const first = send({ durationSeconds: 600 }, input, { ...held, durationSeconds: 330 });
    const again = send({ durationSeconds: 600 }, forgetWhatWasSeen(input), {
      ...held,
      durationSeconds: 492,
    });
    expect(first).toEqual({ durationSeconds: 600, seen: { durationSeconds: 330 } });
    expect(again).toEqual({ durationSeconds: 600 });
  });

  it('sends a change an earlier version kept as that version sent it', () => {
    expect(send({ artist: 'Ohm' }, false)).toEqual({ artist: 'Ohm' });
    expect(send({ artist: 'Ohm' }, undefined)).toEqual({ artist: 'Ohm' });
    expect(send({ artist: 'Ohm' }, { seen: 'none' })).toEqual({ artist: 'Ohm' });
  });
});
