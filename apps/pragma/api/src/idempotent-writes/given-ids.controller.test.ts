import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  type AuthenticatedApp,
  buildAuthenticatedApp,
  jsonRequest,
  readJson,
} from '../../../test/auth-utils';
import {
  runWithWritesToTableHeld,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';

const notifyBand = vi.hoisted(() => vi.fn(() => Promise.resolve('no-recipients' as const)));
vi.mock(import('../notifications/notifications.service'), async (importOriginal) => ({
  ...(await importOriginal()),
  notifyBand,
}));

const rowSchema = z.looseObject({ id: z.guid() });
const createdSchema = z.record(z.string(), z.unknown());
const entriesSchema = z.object({
  entries: z.array(z.object({ id: z.guid(), songId: z.guid(), position: z.number() })),
});
const breaksSchema = z.object({
  breaks: z.array(z.object({ id: z.guid(), songsBefore: z.number() })),
});
const ID_TAKEN = { error: 'id-taken' };

const BAND_CREATES = [
  { path: '/api/tasks', table: 'task', name: 'task', body: { title: 'Buy strings' }, notices: 0 },
  {
    path: '/api/bars',
    table: 'bar',
    name: 'bar',
    body: { name: 'La Java', status: 'lead' },
    notices: 0,
  },
  {
    path: '/api/songs',
    table: 'song',
    name: 'song',
    body: { title: 'Heroes', status: 'idea', deezerTrackId: '3' },
    notices: 1,
  },
  {
    path: '/api/sessions',
    table: 'session',
    name: 'session',
    body: { kind: 'practice', date: '2099-03-01T19:00:00Z' },
    notices: 1,
  },
  {
    path: '/api/sessions',
    table: 'session',
    name: 'session',
    body: { kind: 'concert', date: '2099-03-01T19:00:00Z', venue: 'La Java', capacity: 80 },
    notices: 1,
  },
  {
    path: '/api/setlists',
    table: 'setlist_sheet',
    name: 'setlist',
    body: { name: 'Set 1' },
    notices: 1,
  },
  {
    path: '/api/instruments',
    table: 'instrument',
    name: 'instrument',
    body: { name: 'Bass', family: 'harmonic' },
    notices: 0,
  },
  {
    path: '/api/improvements',
    table: 'improvement',
    name: 'improvement',
    body: { title: 'Dark mode' },
    notices: 0,
  },
  {
    path: '/api/members',
    table: 'member',
    name: 'member',
    body: { firstName: 'Nina' },
    notices: 0,
  },
];

// @FollowsBlueprint test-back-e2e
describe('a create that names the identifier of its row', () => {
  let session: AuthenticatedApp;

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    session = await buildAuthenticatedApp();
    notifyBand.mockClear();
  });

  async function post(path: string, body: unknown, author = session): Promise<Response> {
    return await jsonRequest(author.app, path, {
      method: 'POST',
      body,
      cookieHeader: author.cookieHeader,
    });
  }

  async function put(path: string, body: unknown): Promise<Response> {
    const { app, cookieHeader } = session;
    return await jsonRequest(app, path, { method: 'PUT', body, cookieHeader });
  }

  async function createRow(path: string, name: string, body: object): Promise<string> {
    const created = await readJson(await post(path, body), createdSchema);
    return rowSchema.parse(created[name]).id;
  }

  async function readEntryIds(setlistId: string): Promise<string[]> {
    const { app, cookieHeader } = session;
    const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader });
    return (await readJson(response, entriesSchema)).entries.map((entry) => entry.id);
  }

  async function createSetlistOf(titles: readonly string[]) {
    const setlistId = await createRow('/api/setlists', 'setlist', { name: 'Set 1' });
    const songIds: string[] = [];
    for (const title of titles) {
      songIds.push(await createRow('/api/songs', 'song', { title, status: 'idea' }));
    }
    return { setlistId, songIds, path: `/api/setlists/${setlistId}` };
  }

  it.each(BAND_CREATES)(
    'writes one $name under it, and answers the existing one to a second create',
    async ({ path, name, body, notices }) => {
      const id = randomUUID();
      const other = await buildAuthenticatedApp('Other');
      const first = await post(path, { ...body, id });
      const second = await post(path, { ...body, id }, other);

      expect([first.status, second.status]).toStrictEqual([201, 201]);
      const written = await readJson(first, createdSchema);
      expect(rowSchema.parse(written[name]).id).toBe(id);
      expect(await readJson(second, createdSchema)).toStrictEqual(written);
      expect(notifyBand).toHaveBeenCalledTimes(notices);
    },
  );

  it.each(BAND_CREATES)(
    'writes one $name when two creates of one identifier arrive together',
    async ({ path, table, name, body, notices }) => {
      const id = randomUUID();
      const other = await buildAuthenticatedApp('Other');
      const answers = await runWithWritesToTableHeld(table, 2, () =>
        Promise.all([post(path, { ...body, id }), post(path, { ...body, id }, other)]),
      );

      expect(answers.map((answer) => answer.status)).toStrictEqual([201, 201]);
      for (const answer of answers) {
        const written = await readJson(answer, createdSchema);
        expect(rowSchema.parse(written[name]).id).toBe(id);
      }
      expect(notifyBand).toHaveBeenCalledTimes(notices);
    },
  );

  it('still refuses a song whose Deezer track another song holds', async () => {
    const song = { title: 'Heroes', status: 'idea', deezerTrackId: '3' };
    await post('/api/songs', song);
    const refused = await post('/api/songs', { ...song, id: randomUUID() });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: 'deezer-track-taken' });
  });

  it('answers an improvement with the votes it holds by then', async () => {
    const { app, cookieHeader } = session;
    const body = { id: randomUUID(), title: 'Dark mode' };
    await post('/api/improvements', body);
    await jsonRequest(app, `/api/improvements/${body.id}/vote`, { method: 'PUT', cookieHeader });
    const again = await post('/api/improvements', body);
    expect(await again.json()).toMatchObject({
      improvement: { voteCount: 1, votedByViewer: true },
    });
  });

  it('answers an instrument with the players it has by then', async () => {
    const { app, cookieHeader, memberId } = session;
    const body = { id: randomUUID(), name: 'Bass', family: 'harmonic' };
    await post('/api/instruments', body);
    await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      method: 'PUT',
      body: { instrumentIds: [body.id] },
      cookieHeader,
    });
    const again = await post('/api/instruments', body);
    expect(await again.json()).toMatchObject({ instrument: { players: [{ memberId }] } });
  });

  it('does not link a setlist to its session again once a member unlinked it', async () => {
    const { app, cookieHeader } = session;
    const sessionId = await createRow('/api/sessions', 'session', {
      kind: 'practice',
      date: '2099-03-01T19:00:00Z',
    });
    const body = { id: randomUUID(), name: 'Set 1', sessionId };
    await post('/api/setlists', body);
    await jsonRequest(app, `/api/setlists/${body.id}/sessions/${sessionId}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect((await post('/api/setlists', body)).status).toBe(201);
    const linked = await jsonRequest(app, `/api/setlists/by-session/${sessionId}`, {
      cookieHeader,
    });
    expect(await linked.json()).toStrictEqual({ setlists: [] });
  });

  it('puts an entry at the index it names, in one request, breaks staying in their slots', async () => {
    const { path, setlistId, songIds } = await createSetlistOf(['A', 'B', 'C']);
    const [firstId = '', secondId = '', restoredId = ''] = songIds.map(() => randomUUID());
    await post(`${path}/entries/batch`, {
      songIds: songIds.slice(0, 2),
      entryIds: [firstId, secondId],
    });
    await post(`${path}/breaks`, { afterEntryId: firstId });
    notifyBand.mockClear();
    const restored = { id: restoredId, songId: songIds[2], index: 0 };
    const first = await post(`${path}/entries`, restored);
    const second = await post(`${path}/entries`, restored);

    expect(await first.json()).toMatchObject({ entry: { id: restoredId, position: 0 } });
    expect(second.status).toBe(201);
    expect(await second.json()).toMatchObject({ entry: { id: restoredId, position: 0 } });
    expect(await readEntryIds(setlistId)).toStrictEqual([restoredId, firstId, secondId]);
    const { app, cookieHeader } = session;
    const breaks = await jsonRequest(app, `${path}/breaks`, { cookieHeader });
    expect((await readJson(breaks, breaksSchema)).breaks).toMatchObject([{ songsBefore: 1 }]);
    expect(notifyBand).toHaveBeenCalledTimes(1);
  });

  it('puts a returned song after the songs and breaks it followed, one of them gone', async () => {
    const { path, setlistId, songIds } = await createSetlistOf(['A', 'B', 'C']);
    const [firstId = '', secondId = '', restoredId = ''] = songIds.map(() => randomUUID());
    const breakId = randomUUID();
    await post(`${path}/entries/batch`, {
      songIds: songIds.slice(0, 2),
      entryIds: [firstId, secondId],
    });
    await post(`${path}/breaks`, { id: breakId, afterEntryId: firstId });
    const precedingIds = [firstId, breakId, randomUUID()];
    await post(`${path}/entries`, { id: restoredId, songId: songIds[2], precedingIds });

    expect(await readEntryIds(setlistId)).toStrictEqual([firstId, restoredId, secondId]);
    const { app, cookieHeader } = session;
    const breaks = await jsonRequest(app, `${path}/breaks`, { cookieHeader });
    expect((await readJson(breaks, breaksSchema)).breaks).toMatchObject([{ songsBefore: 1 }]);
  });

  it('puts an entry last when the index is past the end or absent', async () => {
    const { path, setlistId, songIds } = await createSetlistOf(['A', 'B', 'C']);
    const ids = songIds.map(() => randomUUID());
    await post(`${path}/entries`, { id: ids[0], songId: songIds[0] });
    await post(`${path}/entries`, { id: ids[1], songId: songIds[1], index: 9 });
    await post(`${path}/entries`, { id: ids[2], songId: songIds[2] });
    expect(await readEntryIds(setlistId)).toStrictEqual(ids);
  });

  it('adds a batch of songs once, under the identifiers it names', async () => {
    const { path, setlistId, songIds } = await createSetlistOf(['A', 'B']);
    const batch = { songIds, entryIds: [randomUUID(), randomUUID()] };
    notifyBand.mockClear();
    const first = await post(`${path}/entries/batch`, batch);
    const second = await post(`${path}/entries/batch`, batch);

    expect(await second.json()).toStrictEqual(await first.json());
    expect(await readEntryIds(setlistId)).toStrictEqual(batch.entryIds);
    expect(notifyBand).toHaveBeenCalledTimes(1);
  });

  it('refuses a batch whose identifiers do not match its songs one for one', async () => {
    const { path, songIds } = await createSetlistOf(['A', 'B']);
    const repeated = randomUUID();
    const tooFew = await post(`${path}/entries/batch`, { songIds, entryIds: [randomUUID()] });
    const twice = await post(`${path}/entries/batch`, { songIds, entryIds: [repeated, repeated] });
    expect([tooFew.status, twice.status]).toStrictEqual([400, 400]);
  });

  it('writes one break under it, and tells the band once', async () => {
    const { path, songIds } = await createSetlistOf(['A']);
    const entryId = randomUUID();
    await post(`${path}/entries`, { id: entryId, songId: songIds[0] });
    notifyBand.mockClear();
    const pause = { id: randomUUID(), afterEntryId: entryId, label: 'Beer' };
    const first = await post(`${path}/breaks`, pause);
    const second = await post(`${path}/breaks`, pause);

    const written = await first.json();
    expect(written).toMatchObject({ setlistBreak: { id: pause.id }, breaks: [{ id: pause.id }] });
    expect(await second.json()).toStrictEqual(written);
    expect(notifyBand).toHaveBeenCalledTimes(1);
  });

  it('refuses an identifier that belongs to another setlist, and shows nothing of it', async () => {
    const mine = await createSetlistOf(['A']);
    const other = await createSetlistOf(['B']);
    const entryId = randomUUID();
    const breakId = randomUUID();
    const ownEntryId = randomUUID();
    await post(`${other.path}/entries`, { id: entryId, songId: other.songIds[0], notes: 'secret' });
    await post(`${other.path}/breaks`, { id: breakId, afterEntryId: entryId });
    await post(`${mine.path}/entries`, { id: ownEntryId, songId: mine.songIds[0] });

    const refused = [
      await post(`${mine.path}/entries`, { id: entryId, songId: mine.songIds[0] }),
      await post(`${mine.path}/entries/batch`, { songIds: mine.songIds, entryIds: [entryId] }),
      await post(`${mine.path}/breaks`, { id: breakId, afterEntryId: ownEntryId }),
    ];

    for (const response of refused) {
      expect(response.status).toBe(409);
      expect(await response.json()).toStrictEqual(ID_TAKEN);
    }
    expect(await readEntryIds(mine.setlistId)).toStrictEqual([ownEntryId]);
  });

  it('closes a vote into the songs it lists, under the identifiers it names', async () => {
    const { setlistId, songIds, path } = await createSetlistOf(['A', 'B']);
    const entryIds = songIds.map(() => randomUUID());
    await put(`${path}/vote-status`, { status: 'voting', targetSongCount: 2 });
    await put(`${path}/votes/${songIds[0] ?? ''}`, { points: 3 });

    const unevenlyNamed = await post(`${path}/close`, { songIds, entryIds: entryIds.slice(1) });
    const closed = await post(`${path}/close`, { songIds, entryIds });

    expect([unevenlyNamed.status, closed.status]).toStrictEqual([400, 200]);
    expect(await readEntryIds(setlistId)).toStrictEqual(entryIds);
  });

  it('copies gear under the identifiers it names, and names the item it left out', async () => {
    const [from, to] = [randomUUID(), randomUUID()];
    const concert = { kind: 'concert', venue: 'La Java', capacity: 80 };
    await post('/api/sessions', { ...concert, id: from, date: '2099-03-01T19:00:00Z' });
    await post('/api/sessions', { ...concert, id: to, date: '2099-04-01T19:00:00Z' });
    const itemIds: readonly string[] = [randomUUID(), randomUUID()];
    for (const id of itemIds) await post(`/api/gear-items/${from}`, { id, label: 'Amp' });
    const named = { itemId: itemIds[0], id: randomUUID() };

    const copied = await post(`/api/gear-items/${to}/copy`, {
      fromSessionId: from,
      copies: [named],
    });

    const { items } = await readJson(copied, z.object({ items: z.array(rowSchema) }));
    expect(items).toHaveLength(itemIds.length);
    expect(items.map(({ id }) => id)).toContain(named.id);
    expect(items.some(({ id }) => itemIds.includes(id))).toBe(false);
  });

  it('writes one comment under it, and refuses one that belongs to another take', async () => {
    const songId = await createRow('/api/songs', 'song', { title: 'Heroes', status: 'idea' });
    const takeIds = [randomUUID(), randomUUID()];
    for (const takeId of takeIds) {
      await post('/api/takes', {
        id: takeId,
        objectKey: `take/${songId}/${takeId}.webm`,
        songId,
        recordedAt: '2026-12-01T19:00:00Z',
        durationSeconds: 60,
        contentType: 'audio/webm',
        source: 'live',
        queued: false,
      });
    }
    notifyBand.mockClear();
    const comment = { id: randomUUID(), body: 'Too fast' };
    const commentTake = () => post(`/api/takes/${takeIds[0] ?? ''}/comments`, comment);
    const [first, second] = await runWithWritesToTableHeld('take_comment', 2, () =>
      Promise.all([commentTake(), commentTake()]),
    );
    const elsewhere = await post(`/api/takes/${takeIds[1] ?? ''}/comments`, comment);

    expect(first.status).toBe(201);
    const written: unknown = await first.json();
    expect(await second.json()).toStrictEqual(written);
    expect(await (await commentTake()).json()).toStrictEqual(written);
    expect(notifyBand).toHaveBeenCalledTimes(1);
    expect(elsewhere.status).toBe(409);
    expect(await elsewhere.json()).toStrictEqual(ID_TAKEN);
  });
});
