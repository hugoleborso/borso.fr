import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  type AuthenticatedApp,
  buildAuthenticatedApp,
  createMemberDirectly,
  jsonRequest,
  readJson,
} from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import {
  createComposition,
  createInspiration,
  createLane,
  placeClip,
} from '../../../test/sketch-utils';
import { setlistVoteTable } from '../setlists/setlists.schema';

const PLACES = ['first', 'second'] as const;
const CONCERT_DATE = '2099-03-01T20:00:00.000Z';
const TARGET_SONG_COUNT = 8;

const rowsEnvelope = z.record(z.string(), z.unknown());
const rowSchema = z.record(z.string(), z.unknown());
const instrumentSchema = z.object({ id: z.guid() });
const createdSchema = z.record(z.string(), z.object({ id: z.guid() }));
const boardEnvelope = z.object({
  budget: z.object({ spent: z.number() }),
  tallies: z.array(
    z.object({ songId: z.guid(), pointsByMember: z.record(z.string(), z.number()) }),
  ),
});
const voteListEnvelope = z.object({
  votes: z.array(
    z.object({ setlistId: z.guid(), memberId: z.guid(), songId: z.guid(), points: z.number() }),
  ),
});
const catalogueEnvelope = z.object({
  setlists: z.array(
    z.object({
      id: z.guid(),
      targetSongCount: z.number().nullable(),
      sessionPlaces: z.array(z.object({ sessionId: z.guid(), position: z.number() })),
    }),
  ),
});
const orderedSetlistsEnvelope = z.object({ setlists: z.array(z.object({ id: z.guid() })) });

interface Band {
  readonly songIds: readonly string[];
  readonly setlistIds: readonly string[];
  readonly concertIds: readonly string[];
  readonly memberIds: readonly string[];
  readonly compositionIds: readonly string[];
  readonly takeIds: readonly string[];
}

async function send(
  band: AuthenticatedApp,
  method: 'POST' | 'PUT',
  path: string,
  body: unknown,
): Promise<Response> {
  const response = await jsonRequest(band.app, path, {
    method,
    body,
    cookieHeader: band.cookieHeader,
  });
  if (!response.ok) throw new Error(`${method} ${path} answered ${String(response.status)}`);
  return response;
}

async function create(
  band: AuthenticatedApp,
  path: string,
  key: string,
  body: unknown,
): Promise<string> {
  const created = (await readJson(await send(band, 'POST', path, body), createdSchema))[key];
  if (created === undefined) throw new Error(`no ${key} in the response`);
  return created.id;
}

async function createForEachPlace(
  createOne: (place: string, index: number) => Promise<string>,
): Promise<string[]> {
  const ids: string[] = [];
  for (const [index, place] of PLACES.entries()) ids.push(await createOne(place, index));
  return ids;
}

async function seedSetlist(
  band: AuthenticatedApp,
  name: string,
  songIds: readonly string[],
): Promise<string> {
  const setlistId = await create(band, '/api/setlists', 'setlist', { name });
  for (const songId of songIds) {
    const entryId = await create(band, `/api/setlists/${setlistId}/entries`, 'entry', { songId });
    await send(band, 'POST', `/api/setlists/${setlistId}/breaks`, {
      afterEntryId: entryId,
      label: name,
    });
  }
  return setlistId;
}

async function seedTake(band: AuthenticatedApp, songId: string): Promise<string> {
  const id = randomUUID();
  await send(band, 'POST', '/api/takes', {
    id,
    objectKey: `take/${songId}/${id}.webm`,
    songId,
    recordedAt: CONCERT_DATE,
    durationSeconds: 232,
    contentType: 'audio/webm',
    source: 'upload',
    queued: false,
  });
  await send(band, 'POST', `/api/takes/${id}/comments`, { body: 'tighter', atSeconds: 12 });
  return id;
}

async function seedBand(band: AuthenticatedApp): Promise<Band> {
  const songIds = await createForEachPlace(
    async (title) => await create(band, '/api/songs', 'song', { title, status: 'idea' }),
  );
  const instrumentIds = await createForEachPlace(
    async (name) => await create(band, '/api/instruments', 'instrument', { name, family: 'vocal' }),
  );
  const memberIds = [band.memberId, await createMemberDirectly(band.app, 'Grace')];
  for (const [index, memberId] of memberIds.entries()) {
    await send(band, 'PUT', `/api/members/${memberId}/instruments`, {
      instrumentIds: instrumentIds.slice(index),
    });
  }
  for (const songId of songIds) {
    for (const score of [3, 7]) {
      await send(band, 'PUT', '/api/mastery/overrides', {
        memberId: band.memberId,
        instrumentId: instrumentIds[0],
        songId,
        score,
      });
    }
  }
  const setlistIds = await createForEachPlace(
    async (name, index) => await seedSetlist(band, name, songIds.slice(index)),
  );
  for (const setlistId of setlistIds) {
    await send(band, 'PUT', `/api/setlists/${setlistId}/vote-status`, {
      status: 'voting',
      targetSongCount: TARGET_SONG_COUNT,
    });
    await send(band, 'PUT', `/api/setlists/${setlistId}/votes/${songIds[0]}`, { points: 2 });
  }
  const concertIds = await createForEachPlace(
    async (venue) =>
      await create(band, '/api/sessions', 'session', {
        kind: 'concert',
        date: CONCERT_DATE,
        venue,
        capacity: 200,
      }),
  );
  for (const concertId of concertIds) {
    await create(band, `/api/gear-items/${concertId}`, 'item', {
      id: randomUUID(),
      label: 'Amp',
    });
    const response = await jsonRequest(
      band.app,
      `/api/concert-registrations/concerts/${concertId}/announcement`,
      { method: 'PATCH', body: { message: `at ${concertId}` }, cookieHeader: band.cookieHeader },
    );
    expect(response.status).toBe(200);
  }
  const inspirationId = await createInspiration(band);
  const compositionIds = await createForEachPlace(async (title) => {
    const compositionId = await createComposition(band, title);
    const laneId = await createLane(band, compositionId);
    await placeClip(band, { compositionId, laneId, inspirationId });
    return compositionId;
  });
  const takeIds = await createForEachPlace(
    async (_place, index) => await seedTake(band, songIds[index] ?? ''),
  );
  return { songIds, setlistIds, concertIds, memberIds, compositionIds, takeIds };
}

async function readRows(band: AuthenticatedApp, path: string, key: string): Promise<unknown[]> {
  const response = await jsonRequest(band.app, path, { cookieHeader: band.cookieHeader });
  expect(response.status).toBe(200);
  return z.array(z.unknown()).parse((await readJson(response, rowsEnvelope))[key]);
}

async function readRowsOfEach(
  band: AuthenticatedApp,
  ids: readonly string[],
  pathOf: (id: string) => string,
  key: string,
): Promise<unknown[]> {
  const lists = await Promise.all(ids.map(async (id) => await readRows(band, pathOf(id), key)));
  return lists.flat();
}

function sortRows(rows: readonly unknown[]): readonly string[] {
  return rows.map((row) => JSON.stringify(row)).toSorted();
}

interface WholeRead {
  readonly path: string;
  readonly key: string;
  readonly listByItem: (band: AuthenticatedApp, seeded: Band) => Promise<unknown[]>;
}

const WHOLE_READS: readonly WholeRead[] = [
  {
    path: '/api/setlists/entries',
    key: 'entries',
    listByItem: async (band, { setlistIds }) =>
      await readRowsOfEach(band, setlistIds, (id) => `/api/setlists/${id}/entries`, 'entries'),
  },
  {
    path: '/api/setlists/breaks',
    key: 'breaks',
    listByItem: async (band, { setlistIds }) =>
      await readRowsOfEach(band, setlistIds, (id) => `/api/setlists/${id}/breaks`, 'breaks'),
  },
  {
    path: '/api/gear-items',
    key: 'items',
    listByItem: async (band, { concertIds }) =>
      await readRowsOfEach(band, concertIds, (id) => `/api/gear-items/${id}`, 'items'),
  },
  {
    path: '/api/takes',
    key: 'takes',
    listByItem: async (band, { songIds }) =>
      await readRowsOfEach(band, songIds, (id) => `/api/takes?songId=${id}`, 'takes'),
  },
  {
    path: '/api/takes/comments',
    key: 'comments',
    listByItem: async (band, { takeIds }) =>
      await readRowsOfEach(band, takeIds, (id) => `/api/takes/${id}/comments`, 'comments'),
  },
  {
    path: '/api/mastery/overrides',
    key: 'overrides',
    listByItem: async (band, { songIds }) =>
      await readRowsOfEach(band, songIds, (id) => `/api/mastery/overrides/${id}`, 'overrides'),
  },
  {
    path: '/api/mastery/history',
    key: 'changes',
    listByItem: async (band, { songIds }) =>
      await readRowsOfEach(band, songIds, (id) => `/api/mastery/history/${id}`, 'changes'),
  },
  {
    path: '/api/members/instruments',
    key: 'memberInstruments',
    listByItem: async (band, { memberIds }) => {
      const lists = await Promise.all(
        memberIds.map(async (memberId) => {
          const rows = await readRows(band, `/api/members/${memberId}/instruments`, 'instruments');
          return rows.map((row) => ({ memberId, instrumentId: instrumentSchema.parse(row).id }));
        }),
      );
      return lists.flat();
    },
  },
  ...(['lanes', 'clips'] as const).map((key): WholeRead => ({
    path: `/api/sketches/${key}`,
    key,
    listByItem: async (band, { compositionIds }) => {
      const lists = await Promise.all(
        compositionIds.map(async (id) => {
          const response = await jsonRequest(band.app, `/api/sketches/${id}`, {
            cookieHeader: band.cookieHeader,
          });
          const { sketch } = await readJson(response, z.object({ sketch: rowSchema }));
          return z.array(z.unknown()).parse(sketch[key]);
        }),
      );
      return lists.flat();
    },
  })),
  {
    path: '/api/concert-registrations/announcements',
    key: 'announcements',
    listByItem: async (band, { concertIds }) =>
      await Promise.all(
        concertIds.map(async (sessionId) => {
          const response = await jsonRequest(
            band.app,
            `/api/concert-registrations/concerts/${sessionId}/announcement`,
            { cookieHeader: band.cookieHeader },
          );
          return { sessionId, ...(await readJson(response, rowSchema)) };
        }),
      ),
  },
];

// @FollowsBlueprint test-back-e2e
describe('the lists read for the whole band at once (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it.each([...WHOLE_READS.map((read) => read.path), '/api/setlists/votes'])(
    'refuses %s without a session cookie',
    async (path) => {
      const { app } = await buildAuthenticatedApp();
      expect((await jsonRequest(app, path)).status).toBe(401);
    },
  );

  it('gives in one request what the routes of each thing give one by one', async () => {
    const band = await buildAuthenticatedApp();
    const seeded = await seedBand(band);
    for (const { path, key, listByItem } of WHOLE_READS) {
      const oneByOne = sortRows(await listByItem(band, seeded));
      const atOnce = sortRows(await readRows(band, path, key));
      expect(oneByOne.length).toBeGreaterThan(1);
      expect({ path, rows: atOnce }).toStrictEqual({ path, rows: oneByOne });
    }
  });

  it('gives the votes of every setlist, which add up to the board of each one', async () => {
    const band = await buildAuthenticatedApp();
    const { setlistIds } = await seedBand(band);
    const response = await jsonRequest(band.app, '/api/setlists/votes', {
      cookieHeader: band.cookieHeader,
    });
    const { votes } = await readJson(response, voteListEnvelope);
    expect(votes).toHaveLength((await testDatabase().select().from(setlistVoteTable)).length);
    for (const setlistId of setlistIds) {
      const boardResponse = await jsonRequest(band.app, `/api/setlists/${setlistId}/votes`, {
        cookieHeader: band.cookieHeader,
      });
      const { budget, tallies } = await readJson(boardResponse, boardEnvelope);
      const ownVotes = votes.filter((vote) => vote.setlistId === setlistId);
      expect(ownVotes).toStrictEqual([
        { setlistId, memberId: band.memberId, songId: tallies[0]?.songId, points: budget.spent },
      ]);
    }
  });

  it('gives with each setlist its target and its place in each session', async () => {
    const band = await buildAuthenticatedApp();
    const { setlistIds, concertIds } = await seedBand(band);
    const [concertId = ''] = concertIds;
    for (const setlistId of setlistIds.toReversed()) {
      await send(band, 'POST', `/api/setlists/${setlistId}/sessions`, { sessionId: concertId });
    }
    const response = await jsonRequest(band.app, '/api/setlists', {
      cookieHeader: band.cookieHeader,
    });
    const { setlists } = await readJson(response, catalogueEnvelope);
    expect(setlists.map((setlist) => setlist.targetSongCount)).toStrictEqual(
      setlists.map(() => TARGET_SONG_COUNT),
    );
    const placed = setlists.toSorted(
      (left, right) =>
        (left.sessionPlaces[0]?.position ?? 0) - (right.sessionPlaces[0]?.position ?? 0),
    );
    const inOrder = await readJson(
      await jsonRequest(band.app, `/api/setlists/by-session/${concertId}`, {
        cookieHeader: band.cookieHeader,
      }),
      orderedSetlistsEnvelope,
    );
    expect(placed.map((setlist) => setlist.id)).toStrictEqual(
      inOrder.setlists.map((setlist) => setlist.id),
    );
    expect(placed.map((setlist) => setlist.sessionPlaces)).toStrictEqual([
      [{ sessionId: concertId, position: 0 }],
      [{ sessionId: concertId, position: 1 }],
    ]);
  });
});
