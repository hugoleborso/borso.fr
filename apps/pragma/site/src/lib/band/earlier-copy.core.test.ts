import { QueryClient, dehydrate } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { bandListKey, type KeptList } from './band-lists.core';
import { moveEarlierCopy } from './earlier-copy.core';

const NOW = new Date('2026-12-25T20:00:00.000Z');
const CONCERT = { id: 'concert-1', kind: 'concert', date: '2026-12-26T19:30:00.000Z' };
const PAST = { id: 'concert-0', kind: 'concert', date: '2026-12-17T19:30:00.000Z' };

type EarlierRead = readonly [queryKey: readonly (string | null)[], data: unknown, readAt?: number];

function writeCopy(reads: readonly EarlierRead[]): string {
  const client = new QueryClient();
  for (const [queryKey, data, updatedAt = 1_000] of reads) {
    client.setQueryData(queryKey, data, { updatedAt });
  }
  return JSON.stringify({ buster: 'earlier', timestamp: 1, clientState: dehydrate(client) });
}

function move(reads: readonly EarlierRead[]) {
  const moved = moveEarlierCopy(writeCopy(reads), NOW);
  const queries = moved?.clientState.queries ?? [];
  const find = (queryKey: readonly unknown[]) =>
    queries.find((query) => query.queryHash === JSON.stringify(queryKey));
  return {
    find,
    keys: queries.map((query) => query.queryKey),
    list: (name: Parameters<typeof bandListKey>[0]) => find(bandListKey(name))?.state.data,
  };
}

function whole(rows: object[]): KeptList<object> {
  return { etag: null, rows };
}

function buildFriendsRead(concertId: string): EarlierRead {
  return [
    ['concert-registrations', 'registrations', concertId],
    { registrations: [{ id: `friend-of-${concertId}` }] },
  ];
}

// @FollowsBlueprint test-pure-unit
describe('moveEarlierCopy', () => {
  it.each([
    ['sessions', ['sessions', 'list'], { sessions: [PAST] }, [PAST]],
    ['songs', ['songs', 'list'], { songs: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['transitionNotes', ['transition-comments', 'list'], { comments: [] }, []],
    ['members', ['members', 'list'], { members: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['instruments', ['instruments', 'list'], { instruments: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['masteryDefaults', ['mastery', 'defaults'], { defaults: [{ score: 1 }] }, [{ score: 1 }]],
    ['tasks', ['tasks', 'list'], { tasks: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['compositions', ['compositions', 'list'], { compositions: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['inspirations', ['inspirations', 'list'], { inspirations: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['improvements', ['improvements', 'list'], { improvements: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['bars', ['bars', 'list'], { bars: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['bandLinks', ['band-links', 'list'], { bandLinks: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['fanWishes', ['concert-registrations', 'fan-wishes'], { songIds: ['a'] }, [{ songId: 'a' }]],
    ['outreachTemplate', ['outreach', 'template'], { subject: 'Hi' }, [{ subject: 'Hi' }]],
    ['me', ['me', 'profile'], { memberId: 'anna' }, [{ memberId: 'anna' }]],
    ['streaks', ['streaks'], { band: 3 }, [{ band: 3 }]],
    ['studies', ['studies', 'overview'], { studies: [] }, [{ studies: [] }]],
    ['notificationPreferences', ['notifications', 'preferences'], { preferences: [] }, []],
    ['assistantGrants', ['assistant-grants', 'list'], [{ id: 'a' }], [{ id: 'a' }]],
    ['spotifyConnection', ['spotify', 'connection'], { status: 'none' }, [{ status: 'none' }]],
  ] as const)('moves the whole list of %s', (name, queryKey, data, rows) => {
    expect(move([[queryKey, data]]).list(name)).toEqual(whole([...rows]));
  });

  it.each([
    ['setlistEntries', ['setlists', 'entries'], { entries: [{ id: 'a' }] }, [{ id: 'a' }]],
    ['setlistBreaks', ['setlists', 'breaks'], { breaks: [] }, []],
    ['gearItems', ['gear-items', 'checklist'], { items: [{ id: 'a' }] }, [{ id: 'a' }]],
    [
      'memberInstruments',
      ['members', 'instruments'],
      { instruments: [{ id: 'bass' }] },
      [{ memberId: 'owner', instrumentId: 'bass' }],
    ],
    ['masteryOverrides', ['mastery', 'overrides'], { overrides: [{ score: 2 }] }, [{ score: 2 }]],
    ['sketchLanes', ['sketches'], { sketch: { lanes: [{ id: 'a' }], clips: [] } }, [{ id: 'a' }]],
    ['sketchClips', ['sketches'], { sketch: { lanes: [], clips: [{ id: 'b' }] } }, [{ id: 'b' }]],
    ['takeComments', ['takes', 'comments'], { comments: [{ id: 'a' }] }, [{ id: 'a' }]],
    [
      'announcements',
      ['concert-registrations', 'announcement'],
      { message: 'Come' },
      [{ message: 'Come', sessionId: 'owner' }],
    ],
    [
      'setlistVotes',
      ['voting', 'board'],
      { lastScoredAt: 'then', tallies: [{ songId: 'song-1', pointsByMember: { anna: 3 } }] },
      [{ setlistId: 'owner', memberId: 'anna', songId: 'song-1', points: 3, updatedAt: 'then' }],
    ],
  ] as const)('moves the known part of %s, and says whose it is', (name, prefix, data, rows) => {
    expect(move([[[...prefix, 'owner'], data]]).list(name)).toEqual({
      etag: null,
      rows: [...rows],
      onlyOf: ['owner'],
    });
  });

  it('gives each take once, though the song and the concert both listed it', () => {
    const copy = move([
      [['takes', 'ofSong', 'song-1'], { takes: [{ id: 'take-1' }, { id: 'take-2' }] }],
      [['takes', 'ofSession', 'concert-1'], { takes: [{ id: 'take-1' }] }],
    ]);
    expect(copy.list('takes')).toEqual({
      etag: null,
      rows: [{ id: 'take-1' }, { id: 'take-2' }],
      onlyOf: ['song-1', 'concert-1'],
    });
  });

  it('gives each setlist its place in its sessions and its number of songs to reach', () => {
    const setlist = { id: 'set-2', sessionIds: ['concert-1', 'concert-0'] };
    const copy = move([
      [['setlists', 'list'], { setlists: [setlist, { id: 'set-1' }] }],
      [['setlists', 'bySession', 'concert-1'], { setlists: [{ id: 'set-1' }, setlist] }],
      [['setlists', 'detail', 'set-2'], { setlist: { targetSongCount: 12 } }],
    ]);
    expect(copy.list('setlists')).toEqual(
      whole([
        {
          ...setlist,
          targetSongCount: 12,
          sessionPlaces: [
            { sessionId: 'concert-1', position: 1 },
            { sessionId: 'concert-0', position: 0 },
          ],
        },
        { id: 'set-1', targetSongCount: null, sessionPlaces: [] },
      ]),
    );
  });

  it('moves the friends of the next concert only, and forgets those of a past one', () => {
    const copy = move([
      [['sessions', 'list'], { sessions: [PAST, CONCERT] }],
      buildFriendsRead('concert-0'),
      buildFriendsRead('concert-1'),
    ]);
    expect(copy.list('registrations')).toEqual({
      etag: null,
      rows: [{ id: 'friend-of-concert-1' }],
      sessionId: 'concert-1',
    });
    expect(copy.find(['concert-registrations', 'registrations', 'concert-0'])).toBeUndefined();
    expect(copy.find(['concert-registrations', 'registrations', 'concert-1'])).toBeUndefined();
  });

  it('has no friends to move when nobody opened them, or when they cannot be read', () => {
    const sessions: EarlierRead = [['sessions', 'list'], { sessions: [CONCERT] }];
    expect(move([sessions]).list('registrations')).toBeUndefined();
    const broken: EarlierRead = [['concert-registrations', 'registrations', 'concert-1'], {}];
    expect(move([sessions, broken]).list('registrations')).toBeUndefined();
  });

  it('marks what it moved to be read again, as old as its oldest part', () => {
    const copy = move([
      [['setlists', 'entries', 'set-1'], { entries: [] }, 5_000],
      [['setlists', 'entries', 'set-2'], { entries: [] }, 3_000],
    ]);
    expect(copy.find(bandListKey('setlistEntries'))?.state).toMatchObject({
      isInvalidated: true,
      dataUpdatedAt: 3_000,
    });
  });

  it('keeps every other read as it is', () => {
    const copy = move([[['auth', 'session'], { authenticated: true }]]);
    expect(copy.find(['auth', 'session'])?.state).toMatchObject({
      data: { authenticated: true },
      isInvalidated: false,
    });
  });

  it.each([
    ['songs', ['songs', 'list'], { songs: 'none' }],
    ['songs', ['songs', 'list'], null],
    ['fanWishes', ['concert-registrations', 'fan-wishes'], {}],
    ['me', ['me', 'profile'], null],
    ['memberInstruments', ['members', 'instruments', 'anna'], {}],
    ['announcements', ['concert-registrations', 'announcement', 'concert-1'], null],
    ['setlistVotes', ['voting', 'board', 'set-1'], {}],
  ] as const)('never says that %s are none when it cannot read them', (name, queryKey, data) => {
    expect(move([[queryKey, data]]).list(name)).toBeUndefined();
  });

  it('adds nothing for the lists it does not hold', () => {
    expect(move([[['auth', 'session'], { authenticated: true }]]).keys).toEqual([
      ['auth', 'session'],
    ]);
  });

  it('adds nothing for the lists it cannot read, and keeps the part it can', () => {
    const copy = move([
      [['sessions', 'list'], { sessions: [CONCERT] }],
      [['songs', 'list'], { songs: 'none' }],
      [['concert-registrations', 'registrations', 'concert-1'], { registrations: 'none' }],
      [['members', 'instruments', 'anna'], {}],
      [['members', 'instruments', 'bob'], { instruments: [{ id: 'bass' }, { id: 'voice' }] }],
    ]);
    expect(copy.keys).toEqual([
      ['sessions', 'list'],
      ['songs', 'list'],
      ['members', 'instruments', 'anna'],
      ['members', 'instruments', 'bob'],
      bandListKey('sessions'),
      bandListKey('memberInstruments'),
    ]);
    expect(copy.list('memberInstruments')).toEqual({
      etag: null,
      rows: [
        { memberId: 'bob', instrumentId: 'bass' },
        { memberId: 'bob', instrumentId: 'voice' },
      ],
      onlyOf: ['bob'],
    });
  });

  it('does not take a longer key for the one of a list', () => {
    expect(move([[['streaks', 'of-anna'], { band: 3 }]]).list('streaks')).toBeUndefined();
  });

  it('keeps no friends when no concert is coming', () => {
    const friends = { registrations: [{ id: 'friend' }] };
    const copy = move([[['concert-registrations', 'registrations', null], friends]]);
    expect(copy.list('registrations')).toBeUndefined();
  });

  it('leaves out a read that is no read, and one that holds nothing', () => {
    const state = { data: { authenticated: true }, dataUpdatedAt: 1 };
    const kept = { queryKey: ['auth', 'session'], queryHash: 'a', state };
    const queries = [{ ...kept, queryKey: 'auth' }, { ...kept, state: { dataUpdatedAt: 1 } }, kept];
    const clientState = { mutations: [], queries };
    const text = JSON.stringify({ buster: 'earlier', timestamp: 1, clientState });
    expect(moveEarlierCopy(text, NOW)?.clientState.queries).toEqual([kept]);
  });

  it.each([[null], ['{'], ['{"clientState":{}}']])('has nothing to move in %j', (text) => {
    expect(moveEarlierCopy(text, NOW)).toBeNull();
  });
});
