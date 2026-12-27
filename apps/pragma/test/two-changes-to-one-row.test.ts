import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '@api/app';
import { createTake, createTakeComment, mintTakeUpload } from '@api/takes/takes.service';
import { type AuthenticatedApp, buildAuthenticatedApp, jsonRequest } from './auth-utils';
import { testDatabase, truncateAllTables } from './database-utils';

const PRESIGNER_ENV = {
  AWS_ACCESS_KEY_ID: 'AKIA-PRAGMA-TEST',
  AWS_SECRET_ACCESS_KEY: 'pragma-secret-long-enough-for-sigv4-signing',
  AWS_REGION: 'eu-west-3',
  UPLOADS_BUCKET: 'pragma-test-uploads',
} as const;
const TAKE_BYTES = 4_000_000;
const TAKE_SECONDS = 240;
const CONFLICT_STATUS = 409;
const CONCERT = {
  kind: 'concert',
  date: '2099-03-01T19:00:00Z',
  venue: 'Le Truskel',
  capacity: 80,
};

type Row = Readonly<Record<string, unknown>>;
type WriteMethod = 'PUT' | 'PATCH';

const rowSchema = z.record(z.string(), z.unknown());
const identifiedSchema = z.looseObject({ id: z.string() });

interface FieldChange {
  readonly field: string;
  readonly ada: unknown;
  readonly bob: unknown;
}

interface OpenedRow {
  readonly path: string;
  readonly read: () => Promise<Row>;
  readonly key?: Row;
}

interface Band {
  readonly member: AuthenticatedApp;
  readonly ask: (
    path: string,
    method?: 'GET' | 'POST' | WriteMethod,
    body?: unknown,
  ) => Promise<unknown>;
  readonly create: (path: string, body: unknown, envelope: string) => Promise<string>;
  readonly find: (path: string, envelope: string, id: string) => Promise<Row>;
}

interface ListCase {
  readonly route: `${WriteMethod} /api/${string}`;
  readonly same: FieldChange;
  readonly other: Omit<FieldChange, 'bob'> | null;
  readonly open: (band: Band) => Promise<OpenedRow>;
}

function byNumber(left: number, right: number): number {
  return left - right;
}

function readAt(body: unknown, envelope: string): unknown {
  return envelope === '' ? body : rowSchema.parse(body)[envelope];
}

async function openBand(): Promise<Band> {
  const member = await buildAuthenticatedApp('Ada');
  const ask: Band['ask'] = async (path, method = 'GET', body) => {
    const response = await jsonRequest(member.app, path, {
      method,
      body,
      cookieHeader: member.cookieHeader,
    });
    expect(response.ok, `${method} ${path} answered ${String(response.status)}`).toBe(true);
    const answered: unknown = await response.json();
    return answered;
  };
  return {
    member,
    ask,
    create: async (path, body, envelope) =>
      identifiedSchema.parse(readAt(await ask(path, 'POST', body), envelope)).id,
    find: async (path, envelope, id) => {
      const rows = z.array(identifiedSchema).parse(readAt(await ask(path), envelope));
      return rowSchema.parse(rows.find((row) => row.id === id));
    },
  };
}

async function createSong(band: Band, title = 'Creep'): Promise<string> {
  return await band.create('/api/songs', { title, artist: 'Volt', status: 'idea' }, 'song');
}

async function createSetlistWithEntry(band: Band) {
  const setlistId = await band.create('/api/setlists', { name: 'Friday' }, 'setlist');
  const songId = await createSong(band);
  const entryId = await band.create(`/api/setlists/${setlistId}/entries`, { songId }, 'entry');
  return { setlistId, entryId };
}

async function createSketch(band: Band) {
  const compositionId = randomUUID();
  await band.ask('/api/compositions', 'POST', { id: compositionId, title: 'Draft' });
  const laneIds = [randomUUID(), randomUUID()];
  for (const [position, id] of laneIds.entries()) {
    const lane = { id, name: `Lane ${String(position)}`, position };
    await band.ask(`/api/sketches/${compositionId}/lanes`, 'POST', lane);
  }
  return { compositionId, laneIds };
}

async function createInspiration(band: Band): Promise<string> {
  const id = randomUUID();
  await band.ask('/api/inspirations', 'POST', {
    id,
    youtubeVideoId: 'dQw4w9WgXcQ',
    title: 'Riff',
    artist: 'Volt',
    deezerTrackId: null,
    deezerAlbumId: null,
    startSeconds: 0,
    endSeconds: 20,
    note: 'Intro',
  });
  return id;
}

async function createTakeWithComment(band: Band) {
  const songId = await createSong(band);
  const takeId = randomUUID();
  const actor = { memberId: band.member.memberId, now: new Date() };
  const upload = await mintTakeUpload(
    { takeId, songId, contentType: 'audio/mpeg', contentLength: TAKE_BYTES },
    actor.now,
  );
  if (upload.kind !== 'ok') throw new Error('the song refused a take upload');
  await createTake(
    {
      id: takeId,
      objectKey: upload.objectKey,
      songId,
      sessionId: null,
      recordedAt: actor.now.toISOString(),
      durationSeconds: TAKE_SECONDS,
      contentType: 'audio/mpeg',
      source: 'upload',
      queued: false,
      fromPracticeMode: false,
    },
    actor,
  );
  const comment = await createTakeComment(takeId, { body: 'Too fast', atSeconds: 10 }, actor);
  if (comment.kind !== 'ok') throw new Error('the take refused a comment');
  return { takeId, commentId: comment.comment.id };
}

const LIST_CASES: readonly ListCase[] = [
  {
    route: 'PUT /api/songs/:id',
    same: { field: 'artist', ada: 'Ohm', bob: 'Amp' },
    other: { field: 'notes', ada: 'Capo 2' },
    open: async (band) => {
      const id = await createSong(band);
      const read = async () => rowSchema.parse(readAt(await band.ask(`/api/songs/${id}`), 'song'));
      return { path: `/api/songs/${id}`, read };
    },
  },
  {
    route: 'PUT /api/tasks/:id',
    same: { field: 'dueDate', ada: '2099-04-01T19:00:00Z', bob: '2099-05-01T19:00:00Z' },
    other: { field: 'title', ada: 'Book the van' },
    open: async (band) => {
      const task = { title: 'Rent a van', dueDate: '2099-03-01T19:00:00Z' };
      const id = await band.create('/api/tasks', task, 'task');
      return {
        path: `/api/tasks/${id}`,
        read: async () => await band.find('/api/tasks', 'tasks', id),
      };
    },
  },
  {
    route: 'PUT /api/bars/:id',
    same: { field: 'notes', ada: 'Call on Monday', bob: 'Call on Friday' },
    other: { field: 'city', ada: 'Lyon' },
    open: async (band) => {
      const id = await band.create('/api/bars', { name: 'Le Truskel', status: 'lead' }, 'bar');
      return {
        path: `/api/bars/${id}`,
        read: async () => await band.find('/api/bars', 'bars', id),
      };
    },
  },
  {
    route: 'PUT /api/instruments/:id',
    same: { field: 'name', ada: 'Fretless bass', bob: 'Double bass' },
    other: { field: 'family', ada: 'harmonic' },
    open: async (band) => {
      const instrument = { name: 'Bass', family: 'percussive' };
      const id = await band.create('/api/instruments', instrument, 'instrument');
      const read = async () => await band.find('/api/instruments', 'instruments', id);
      return { path: `/api/instruments/${id}`, read };
    },
  },
  {
    route: 'PUT /api/members/:id',
    same: { field: 'firstName', ada: 'Bobby', bob: 'Robert' },
    other: { field: 'color', ada: '#112233' },
    open: async (band) => {
      const id = await band.create('/api/members', { firstName: 'Bob' }, 'member');
      const read = async () => await band.find('/api/members', 'members', id);
      return { path: `/api/members/${id}`, read };
    },
  },
  {
    route: 'PUT /api/me/contact',
    same: { field: 'phone', ada: '0601', bob: '0602' },
    other: { field: 'email', ada: 'ada@example.com' },
    open: async (band) => ({
      path: '/api/me/contact',
      read: async () => rowSchema.parse(await band.ask('/api/me')),
    }),
  },
  {
    route: 'PATCH /api/sketches/:compositionId/lanes/:laneId',
    same: { field: 'name', ada: 'Guitars', bob: 'Keys' },
    other: null,
    open: async (band) => {
      const { compositionId, laneIds } = await createSketch(band);
      const [laneId = ''] = laneIds;
      const read = async () => await band.find('/api/sketches/lanes', 'lanes', laneId);
      return { path: `/api/sketches/${compositionId}/lanes/${laneId}`, read };
    },
  },
  {
    route: 'PATCH /api/sketches/:compositionId/clips/:clipId',
    same: { field: 'offsetSeconds', ada: 30, bob: 60 },
    other: { field: 'laneId', ada: 'the second lane' },
    open: async (band) => {
      const { compositionId, laneIds } = await createSketch(band);
      const [laneId = '', otherLaneId = ''] = laneIds;
      const inspirationId = await createInspiration(band);
      const id = randomUUID();
      const clip = { id, laneId, inspirationId, offsetSeconds: 0 };
      await band.ask(`/api/sketches/${compositionId}/clips`, 'POST', clip);
      const read = async () => await band.find('/api/sketches/clips', 'clips', id);
      return {
        path: `/api/sketches/${compositionId}/clips/${id}`,
        read,
        key: { 'the second lane': otherLaneId },
      };
    },
  },
  {
    route: 'PATCH /api/inspirations/:id',
    same: { field: 'title', ada: 'Bridge', bob: 'Chorus' },
    other: { field: 'note', ada: 'Slower' },
    open: async (band) => {
      const id = await createInspiration(band);
      const read = async () => await band.find('/api/inspirations', 'inspirations', id);
      return { path: `/api/inspirations/${id}`, read };
    },
  },
  {
    route: 'PATCH /api/compositions/:id',
    same: { field: 'title', ada: 'Verse idea', bob: 'Chorus idea' },
    other: null,
    open: async (band) => {
      const id = randomUUID();
      await band.ask('/api/compositions', 'POST', { id, title: 'Draft' });
      const read = async () => await band.find('/api/compositions', 'compositions', id);
      return { path: `/api/compositions/${id}`, read };
    },
  },
  {
    route: 'PATCH /api/takes/:id/comments/:commentId',
    same: { field: 'body', ada: 'Too slow', bob: 'Too loud' },
    other: { field: 'atSeconds', ada: 42 },
    open: async (band) => {
      const { takeId, commentId } = await createTakeWithComment(band);
      const read = async () =>
        await band.find(`/api/takes/${takeId}/comments`, 'comments', commentId);
      return { path: `/api/takes/${takeId}/comments/${commentId}`, read };
    },
  },
  {
    route: 'PUT /api/sessions/:id',
    same: { field: 'venue', ada: 'Supersonic', bob: 'Pop In' },
    other: { field: 'capacity', ada: 120 },
    open: async (band) => {
      const id = await band.create('/api/sessions', CONCERT, 'session');
      const read = async () =>
        rowSchema.parse(readAt(await band.ask(`/api/sessions/${id}`), 'session'));
      return { path: `/api/sessions/${id}`, read };
    },
  },
  {
    route: 'PUT /api/gear-items/:sessionId/:id',
    same: { field: 'label', ada: 'Jack cable', bob: 'XLR cable' },
    other: { field: 'note', ada: 'Five metres' },
    open: async (band) => {
      const sessionId = await band.create('/api/sessions', CONCERT, 'session');
      const id = randomUUID();
      await band.ask(`/api/gear-items/${sessionId}`, 'POST', { id, label: 'Cable' });
      const read = async () => await band.find(`/api/gear-items/${sessionId}`, 'items', id);
      return { path: `/api/gear-items/${sessionId}/${id}`, read };
    },
  },
  {
    route: 'PUT /api/improvements/:id',
    same: { field: 'title', ada: 'Dark theme', bob: 'Night theme' },
    other: { field: 'details', ada: 'For the stage' },
    open: async (band) => {
      const id = await band.create('/api/improvements', { title: 'Theme' }, 'improvement');
      const read = async () => await band.find('/api/improvements', 'improvements', id);
      return { path: `/api/improvements/${id}`, read };
    },
  },
  {
    route: 'PUT /api/setlists/:id',
    same: { field: 'name', ada: 'Saturday', bob: 'Sunday' },
    other: null,
    open: async (band) => {
      const { setlistId } = await createSetlistWithEntry(band);
      const read = async () =>
        rowSchema.parse(readAt(await band.ask(`/api/setlists/${setlistId}`), 'setlist'));
      return { path: `/api/setlists/${setlistId}`, read };
    },
  },
  {
    route: 'PUT /api/setlists/:id/vote-status',
    same: { field: 'targetSongCount', ada: 12, bob: 15 },
    other: { field: 'status', ada: 'voting' },
    open: async (band) => {
      const { setlistId } = await createSetlistWithEntry(band);
      const read = async () =>
        rowSchema.parse(readAt(await band.ask(`/api/setlists/${setlistId}`), 'setlist'));
      return { path: `/api/setlists/${setlistId}/vote-status`, read };
    },
  },
  {
    route: 'PUT /api/setlists/:id/entries/:entryId',
    same: { field: 'notes', ada: 'Start soft', bob: 'Start loud' },
    other: { field: 'capo', ada: 2 },
    open: async (band) => {
      const { setlistId, entryId } = await createSetlistWithEntry(band);
      const read = async () =>
        await band.find(`/api/setlists/${setlistId}/entries`, 'entries', entryId);
      return { path: `/api/setlists/${setlistId}/entries/${entryId}`, read };
    },
  },
  {
    route: 'PUT /api/setlists/:id/breaks/:breakId',
    same: { field: 'label', ada: 'Intermission', bob: 'Tuning' },
    other: null,
    open: async (band) => {
      const { setlistId, entryId } = await createSetlistWithEntry(band);
      const pause = { afterEntryId: entryId, label: 'Pause' };
      const id = await band.create(`/api/setlists/${setlistId}/breaks`, pause, 'setlistBreak');
      const read = async () => await band.find(`/api/setlists/${setlistId}/breaks`, 'breaks', id);
      return { path: `/api/setlists/${setlistId}/breaks/${id}`, read };
    },
  },
  {
    route: 'PATCH /api/concert-registrations/concerts/:sessionId/announcement',
    same: { field: 'message', ada: 'Doors at eight', bob: 'Doors at nine' },
    other: { field: 'prizeLabel', ada: 'Three beers' },
    open: async (band) => {
      const sessionId = await band.create('/api/sessions', CONCERT, 'session');
      const path = `/api/concert-registrations/concerts/${sessionId}/announcement`;
      return { path, read: async () => rowSchema.parse(await band.ask(path)) };
    },
  },
  {
    route: 'PATCH /api/concert-registrations/concerts/:sessionId/announcement',
    same: { field: 'posterS3Key', ada: 'the poster of Ada', bob: 'the poster of Bob' },
    other: null,
    open: async (band) => {
      const sessionId = await band.create('/api/sessions', CONCERT, 'session');
      const path = `/api/concert-registrations/concerts/${sessionId}/announcement`;
      const key = {
        'the poster of Ada': `poster/${sessionId}/ada.png`,
        'the poster of Bob': `poster/${sessionId}/bob.png`,
      };
      return { path, read: async () => rowSchema.parse(await band.ask(path)), key };
    },
  },
  {
    route: 'PUT /api/transition-comments/:a/:b',
    same: { field: 'comment', ada: 'Count four', bob: 'No pause' },
    other: null,
    open: async (band) => {
      const path = `/api/transition-comments/${await createSong(band)}/${await createSong(band, 'Karma Police')}`;
      await band.ask(path, 'PUT', { comment: 'Segue' });
      return { path, read: async () => rowSchema.parse(readAt(await band.ask(path), 'comment')) };
    },
  },
  {
    route: 'PUT /api/outreach/template',
    same: { field: 'body', ada: 'Hello, we are a band', bob: 'Good evening' },
    other: null,
    open: async (band) => {
      const path = '/api/outreach/template';
      await band.ask(path, 'PUT', { body: 'Hello' });
      return { path, read: async () => rowSchema.parse(await band.ask(path)) };
    },
  },
  {
    route: 'PUT /api/mastery/defaults',
    same: { field: 'score', ada: 7, bob: 9 },
    other: null,
    open: async (band) => {
      const instrument = { name: 'Bass', family: 'percussive' };
      const instrumentId = await band.create('/api/instruments', instrument, 'instrument');
      const key = { memberId: band.member.memberId, instrumentId };
      await band.ask('/api/mastery/defaults', 'PUT', { ...key, score: 3 });
      const read = async () => {
        const answered = readAt(await band.ask('/api/mastery/defaults'), 'defaults');
        const rows = z.array(rowSchema).parse(answered);
        return rowSchema.parse(rows.find((row) => row.instrumentId === instrumentId));
      };
      return { path: '/api/mastery/defaults', read, key };
    },
  },
  {
    route: 'PUT /api/mastery/overrides',
    same: { field: 'score', ada: 7, bob: 9 },
    other: null,
    open: async (band) => {
      const instrument = { name: 'Bass', family: 'percussive' };
      const instrumentId = await band.create('/api/instruments', instrument, 'instrument');
      const key = { memberId: band.member.memberId, instrumentId, songId: await createSong(band) };
      await band.ask('/api/mastery/overrides', 'PUT', { ...key, score: 3 });
      const read = async () => {
        const answered = readAt(await band.ask('/api/mastery/overrides'), 'overrides');
        const rows = z.array(rowSchema).parse(answered);
        return rowSchema.parse(rows.find((row) => row.instrumentId === instrumentId));
      };
      return { path: '/api/mastery/overrides', read, key };
    },
  },
];

interface FirstWriteCase {
  readonly route: ListCase['route'];
  readonly same: FieldChange;
  readonly open: (band: Band) => Promise<{ readonly path: string; readonly key: Row }>;
}

async function createInstrument(band: Band): Promise<string> {
  const instrument = { name: 'Bass', family: 'percussive' };
  return await band.create('/api/instruments', instrument, 'instrument');
}

const FIRST_WRITE_CASES: readonly FirstWriteCase[] = [
  {
    route: 'PUT /api/transition-comments/:a/:b',
    same: { field: 'comment', ada: 'Count four', bob: 'No pause' },
    open: async (band) => ({
      path: `/api/transition-comments/${await createSong(band)}/${await createSong(band, 'Karma Police')}`,
      key: {},
    }),
  },
  {
    route: 'PUT /api/outreach/template',
    same: { field: 'body', ada: 'Hello, we are a band', bob: 'Good evening' },
    open: async () => await Promise.resolve({ path: '/api/outreach/template', key: {} }),
  },
  {
    route: 'PUT /api/mastery/defaults',
    same: { field: 'score', ada: 7, bob: 9 },
    open: async (band) => ({
      path: '/api/mastery/defaults',
      key: { memberId: band.member.memberId, instrumentId: await createInstrument(band) },
    }),
  },
  {
    route: 'PUT /api/mastery/overrides',
    same: { field: 'score', ada: 7, bob: 9 },
    open: async (band) => ({
      path: '/api/mastery/overrides',
      key: {
        memberId: band.member.memberId,
        instrumentId: await createInstrument(band),
        songId: await createSong(band),
      },
    }),
  },
];

const ROUTES_HELD_BY_ANOTHER_TEST: Readonly<Record<string, string>> = {
  'PUT /api/setlists/:id/reorder':
    'an order, held by "refuses the later of two different orders" in setlists.controller.test.ts',
  'PUT /api/instruments/order':
    'an order, held by "refuses the later of two different orders of the instruments" in instruments.controller.test.ts',
  'PUT /api/members/:id/instruments':
    'a set, held by "keeps the instrument each of two members gave one member" in members.controller.test.ts',
};

const ROUTES_NO_TWO_MEMBERS_CHANGE: Readonly<Record<string, string>> = {
  'PUT /api/me/password': 'a credential only its own member changes, with the current password',
  'PATCH /api/me/passkeys/:passkeyId':
    'the label of a passkey only its own member reads and changes',
  'PUT /api/notifications/preferences': 'a preference only its own member reads and changes',
  'PUT /api/improvements/:id/vote':
    'the vote of the member who casts it, held or not, with no value',
  'PUT /api/setlists/:id/votes/:songId':
    'the points of the member who gives them, one row per member',
  'PUT /api/setlists/:id/spotify-playlist':
    'an export to Spotify, which changes nothing a member typed',
  'PATCH /api/concert-registrations/registrations/:registrationId':
    'the answers of one visitor, changed with the edit token only that visitor holds',
};

const TWO_FIELD_CASES = LIST_CASES.flatMap((listCase) =>
  listCase.other === null ? [] : [{ ...listCase, other: listCase.other }],
);

function listMountedChanges(): string[] {
  const routes = createApp()
    .routes.filter(({ method }) => method === 'PUT' || method === 'PATCH')
    .map(({ method, path }) => `${method} ${path}`);
  return [...new Set(routes)];
}

async function openRow(listCase: ListCase) {
  const band = await openBand();
  const row = await listCase.open(band);
  const method = listCase.route.startsWith('PATCH') ? 'PATCH' : 'PUT';
  const seen = await row.read();
  const named = row.key ?? {};
  const resolve = (value: unknown) =>
    typeof value === 'string' && named[value] !== undefined ? named[value] : value;
  const identity = Object.fromEntries(
    Object.entries(named).filter(([field]) => !field.includes(' ')),
  );
  return {
    seen,
    read: row.read,
    resolve,
    change: async (field: string, value: unknown) =>
      await jsonRequest(band.member.app, row.path, {
        method,
        body: { ...identity, [field]: resolve(value), seen: { [field]: seen[field] } },
        cookieHeader: band.member.cookieHeader,
      }),
    rewrite: async (field: string, value: unknown) =>
      await band.ask(row.path, method, { ...identity, [field]: resolve(value) }),
  };
}

// @FollowsBlueprint test-back-e2e
describe('two members change one row of a band list (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    for (const [name, value] of Object.entries(PRESIGNER_ENV)) vi.stubEnv(name, value);
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe.each(LIST_CASES)('$route, $same.field', (listCase) => {
    const { same } = listCase;

    it('refuses one of two changes of one field sent at the same moment, and keeps the other', async () => {
      const row = await openRow(listCase);

      const answers = await Promise.all([
        row.change(same.field, same.ada),
        row.change(same.field, same.bob),
      ]);

      expect(answers.map(({ status }) => status).toSorted(byNumber)).toEqual([
        200,
        CONFLICT_STATUS,
      ]);
      expect((await row.read())[same.field]).not.toEqual(row.seen[same.field]);
    });

    it('refuses the later of two changes of one field, whichever arrives first, and leaves the stored value', async () => {
      for (const [first, second] of [
        [same.ada, same.bob],
        [same.bob, same.ada],
      ]) {
        const row = await openRow(listCase);

        const earlier = await row.change(same.field, first);
        const kept = (await row.read())[same.field];
        const later = await row.change(same.field, second);

        expect(earlier.status).toBe(200);
        expect(kept).not.toEqual(row.seen[same.field]);
        expect(later.status).toBe(CONFLICT_STATUS);
        expect(await later.json()).toEqual({ error: 'change-conflict', fields: [same.field] });
        expect((await row.read())[same.field]).toEqual(kept);
      }
    });

    it('applies a change that types the value the row already holds, and one that names nothing seen', async () => {
      const row = await openRow(listCase);
      await row.change(same.field, same.ada);
      const held = (await row.read())[same.field];

      const sameValue = await row.change(same.field, same.ada);
      await row.rewrite(same.field, same.bob);

      expect(sameValue.status).toBe(200);
      expect(held).not.toEqual(row.seen[same.field]);
      expect((await row.read())[same.field]).not.toEqual(held);
    });
  });

  it.each(FIRST_WRITE_CASES)(
    'refuses one of two first writes of $route sent at the same moment by members who both saw nothing',
    async ({ same, open }) => {
      const band = await openBand();
      const { path, key } = await open(band);
      const write = async (value: unknown) =>
        await jsonRequest(band.member.app, path, {
          method: 'PUT',
          body: { ...key, [same.field]: value, seen: { [same.field]: null } },
          cookieHeader: band.member.cookieHeader,
        });

      const answers = await Promise.all([write(same.ada), write(same.bob)]);

      expect(answers.map(({ status }) => status).toSorted(byNumber)).toEqual([
        200,
        CONFLICT_STATUS,
      ]);
    },
  );

  it.each(TWO_FIELD_CASES)(
    'keeps both changes of two different fields of $route, whichever arrives first',
    async (listCase) => {
      const { same, other } = listCase;
      for (const isAdaFirst of [true, false]) {
        const row = await openRow(listCase);
        const changes = [
          async () => await row.change(other.field, other.ada),
          async () => await row.change(same.field, same.bob),
        ];
        const ordered = isAdaFirst ? changes : changes.toReversed();

        const answers = [];
        for (const change of ordered) answers.push((await change()).status);
        const merged = await row.read();

        expect(answers).toEqual([200, 200]);
        expect(merged[other.field]).toEqual(row.resolve(other.ada));
        expect(merged[same.field]).not.toEqual(row.seen[same.field]);
      }
    },
  );

  it('holds every route that changes a row in this table, in another test, or says why two members never change it', () => {
    const decided = new Set([
      ...LIST_CASES.map(({ route }) => route),
      ...Object.keys(ROUTES_HELD_BY_ANOTHER_TEST),
      ...Object.keys(ROUTES_NO_TWO_MEMBERS_CHANGE),
    ]);
    const mounted = listMountedChanges();

    expect(mounted.filter((route) => !decided.has(route))).toEqual([]);
    expect([...decided].filter((route) => !mounted.includes(route))).toEqual([]);
  });
});
