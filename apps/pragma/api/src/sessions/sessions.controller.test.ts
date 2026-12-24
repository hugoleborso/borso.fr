import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  type LockHold,
  runSecondWhileFirstWaitsOnHold,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { sessionTable } from './sessions.schema';

const sessionSchema = z.object({
  id: z.guid(),
  kind: z.string(),
  date: z.string(),
  preparedConcertId: z.guid().nullable(),
  venue: z.string().nullable(),
  capacity: z.number().nullable(),
  friendsCountPerMember: z.unknown(),
});
const singleEnvelope = z.object({ session: sessionSchema });
const listEnvelope = z.object({ sessions: z.array(sessionSchema) });
const setlistEnvelope = z.object({
  setlist: z.object({ id: z.guid(), name: z.string() }),
});
const setlistListEnvelope = z.object({
  setlists: z.array(z.object({ id: z.guid() })),
});
const entriesEnvelope = z.object({ entries: z.array(z.unknown()) });

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const PRACTICE_BODY = { kind: 'practice', date: '2025-09-08T19:00:00Z' };
const CONCERT_BODY = {
  kind: 'concert',
  date: '2025-09-13T18:30:00Z',
  venue: 'Place A',
  capacity: 80,
  friendsCountPerMember: {},
};

type AuthenticatedApp = Awaited<ReturnType<typeof buildAuthenticatedApp>>;

async function createSession(
  { app, cookieHeader }: Pick<AuthenticatedApp, 'app' | 'cookieHeader'>,
  body: Record<string, unknown>,
): Promise<z.infer<typeof sessionSchema>> {
  const response = await jsonRequest(app, '/api/sessions', { method: 'POST', body, cookieHeader });
  return (await readJson(response, singleEnvelope)).session;
}

function holdSessionRow(sessionId: string): LockHold {
  return async (transaction) =>
    await transaction
      .select({ id: sessionTable.id })
      .from(sessionTable)
      .where(eq(sessionTable.id, sessionId))
      .for('update');
}

// @FollowsBlueprint test-back-e2e
describe('sessions controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('rejects every verb without a session cookie', async () => {
    const { app } = await buildAuthenticatedApp();
    expect((await jsonRequest(app, '/api/sessions')).status).toBe(401);
  });

  it('lists coming sessions first, nearest at the top, then past ones', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: {
        kind: 'concert',
        date: '2099-05-01T18:30:00Z',
        venue: 'Les Disquaires',
        capacity: 80,
        friendsCountPerMember: {},
      },
      cookieHeader,
    });
    await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: { kind: 'practice', date: '2020-01-10T19:00:00Z' },
      cookieHeader,
    });
    await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: { kind: 'practice', date: '2099-03-01T19:00:00Z' },
      cookieHeader,
    });
    const list = await readJson(
      await jsonRequest(app, '/api/sessions', { cookieHeader }),
      listEnvelope,
    );
    expect(list.sessions.map((session) => session.date)).toEqual([
      '2099-03-01T19:00:00.000Z',
      '2099-05-01T18:30:00.000Z',
      '2020-01-10T19:00:00.000Z',
    ]);
  });

  it('rejects a payload that mixes concert-only with practice-only fields', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const response = await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: {
        kind: 'practice',
        date: '2025-09-08T19:00:00Z',
        venue: 'should not be here',
      },
      cookieHeader,
    });
    expect(response.status).toBe(400);
  });

  it('updates the concert capacity', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/sessions', {
        method: 'POST',
        body: {
          kind: 'concert',
          date: '2025-09-13T18:30:00Z',
          venue: 'Place A',
          capacity: 80,
          friendsCountPerMember: {},
        },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const update = await jsonRequest(app, `/api/sessions/${created.session.id}`, {
      method: 'PUT',
      body: { capacity: 120 },
      cookieHeader,
    });
    expect(update.status).toBe(200);
    const updated = await readJson(update, singleEnvelope);
    expect(updated.session.capacity).toBe(120);
  });

  it('updates the date, the venue and the friend count in one patch', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberId = crypto.randomUUID();
    const created = await readJson(
      await jsonRequest(app, '/api/sessions', {
        method: 'POST',
        body: {
          kind: 'concert',
          date: '2025-09-13T18:30:00Z',
          venue: 'Place A',
          capacity: 80,
          friendsCountPerMember: {},
        },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const update = await jsonRequest(app, `/api/sessions/${created.session.id}`, {
      method: 'PUT',
      body: {
        date: '2025-10-01T20:00:00Z',
        venue: 'Place B',
        friendsCountPerMember: { [memberId]: 4 },
      },
      cookieHeader,
    });
    expect(update.status).toBe(200);
    const updated = await readJson(update, singleEnvelope);
    expect(new Date(updated.session.date).toISOString()).toBe('2025-10-01T20:00:00.000Z');
    expect(updated.session.venue).toBe('Place B');
    expect(updated.session).not.toHaveProperty('gear');
    expect(updated.session.friendsCountPerMember).toEqual({ [memberId]: 4 });
  });

  it('moves a practice onto another concert it prepares', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const concert = await readJson(
      await jsonRequest(app, '/api/sessions', {
        method: 'POST',
        body: {
          kind: 'concert',
          date: '2025-09-13T18:30:00Z',
          venue: 'Place A',
          capacity: 80,
          friendsCountPerMember: {},
        },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const practice = await readJson(
      await jsonRequest(app, '/api/sessions', {
        method: 'POST',
        body: { kind: 'practice', date: '2025-09-08T19:00:00Z' },
        cookieHeader,
      }),
      singleEnvelope,
    );
    const update = await jsonRequest(app, `/api/sessions/${practice.session.id}`, {
      method: 'PUT',
      body: { preparedConcertId: concert.session.id },
      cookieHeader,
    });
    expect(update.status).toBe(200);
    expect((await readJson(update, singleEnvelope)).session.preparedConcertId).toBe(
      concert.session.id,
    );
  });

  it('keeps a practice and drops the concert it prepares when that concert is deleted', async () => {
    const band = await buildAuthenticatedApp();
    const { app, cookieHeader } = band;
    const deletedConcert = await createSession(band, CONCERT_BODY);
    const keptConcert = await createSession(band, CONCERT_BODY);
    const detached = await createSession(band, {
      ...PRACTICE_BODY,
      preparedConcertId: deletedConcert.id,
    });
    const untouched = await createSession(band, {
      ...PRACTICE_BODY,
      preparedConcertId: keptConcert.id,
    });

    await jsonRequest(app, `/api/sessions/${deletedConcert.id}`, {
      method: 'DELETE',
      cookieHeader,
    });

    const preparedBy = async (id: string): Promise<string | null> => {
      const response = await jsonRequest(app, `/api/sessions/${id}`, { cookieHeader });
      return (await readJson(response, singleEnvelope)).session.preparedConcertId;
    };
    expect(await preparedBy(detached.id)).toBeNull();
    expect(await preparedBy(untouched.id)).toBe(keptConcert.id);
  });

  it('refuses to add a practice that prepares a concert that does not exist', async () => {
    const band = await buildAuthenticatedApp();
    const refused = await jsonRequest(band.app, '/api/sessions', {
      method: 'POST',
      body: { ...PRACTICE_BODY, preparedConcertId: UNKNOWN_ID },
      cookieHeader: band.cookieHeader,
    });

    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: 'session-not-found' });
    expect(await testDatabase().select().from(sessionTable)).toEqual([]);
  });

  it('refuses to link a practice to a concert that does not exist, and changes nothing', async () => {
    const band = await buildAuthenticatedApp();
    const practice = await createSession(band, PRACTICE_BODY);
    const path = `/api/sessions/${practice.id}`;
    const refused = await jsonRequest(band.app, path, {
      method: 'PUT',
      body: { date: '2025-09-09T19:00:00Z', preparedConcertId: UNKNOWN_ID },
      cookieHeader: band.cookieHeader,
    });

    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: 'session-not-found' });
    const reread = await jsonRequest(band.app, path, { cookieHeader: band.cookieHeader });
    expect((await readJson(reread, singleEnvelope)).session).toEqual(practice);
  });

  it('takes the concert a practice already prepares again, and no concert at all', async () => {
    const band = await buildAuthenticatedApp();
    const concert = await createSession(band, CONCERT_BODY);
    const practice = await createSession(band, { ...PRACTICE_BODY, preparedConcertId: concert.id });

    for (const preparedConcertId of [concert.id, null]) {
      const update = await jsonRequest(band.app, `/api/sessions/${practice.id}`, {
        method: 'PUT',
        body: { preparedConcertId },
        cookieHeader: band.cookieHeader,
      });
      expect(update.status).toBe(200);
      expect((await readJson(update, singleEnvelope)).session.preparedConcertId).toBe(
        preparedConcertId,
      );
    }
  });

  it('never leaves a practice preparing a concert deleted while the link was written', async () => {
    const band = await buildAuthenticatedApp();
    const { app, cookieHeader } = band;
    const concert = await createSession(band, CONCERT_BODY);
    const practice = await createSession(band, PRACTICE_BODY);

    const [, removal] = await runSecondWhileFirstWaitsOnHold(
      holdSessionRow(practice.id),
      async () =>
        await jsonRequest(app, `/api/sessions/${practice.id}`, {
          method: 'PUT',
          body: { preparedConcertId: concert.id },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/sessions/${concert.id}`, { method: 'DELETE', cookieHeader }),
    );

    expect(removal.status).toBe(200);
    const stored = await testDatabase()
      .select({ id: sessionTable.id, preparedConcertId: sessionTable.preparedConcertId })
      .from(sessionTable);
    expect(stored).toEqual([{ id: practice.id, preparedConcertId: null }]);
  });

  it('detaches the setlists on session delete, and keeps them', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const songCreate = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: { title: 'X', status: 'idea' },
      cookieHeader,
    });
    const songId = (await readJson(songCreate, z.object({ song: z.object({ id: z.guid() }) }))).song
      .id;

    const sessionCreate = await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: {
        kind: 'concert',
        date: '2025-09-13T18:30:00Z',
        venue: 'X',
        capacity: 0,
        friendsCountPerMember: {},
      },
      cookieHeader,
    });
    const sessionId = (await readJson(sessionCreate, singleEnvelope)).session.id;

    const setlistCreate = await jsonRequest(app, '/api/setlists', {
      method: 'POST',
      body: { name: 'Set 1', sessionId },
      cookieHeader,
    });
    const setlistId = (await readJson(setlistCreate, setlistEnvelope)).setlist.id;

    await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: { songId },
      cookieHeader,
    });

    await jsonRequest(app, `/api/sessions/${sessionId}`, { method: 'DELETE', cookieHeader });

    const afterDelete = await readJson(
      await jsonRequest(app, `/api/setlists/by-session/${sessionId}`, { cookieHeader }),
      setlistListEnvelope,
    );
    expect(afterDelete.setlists).toEqual([]);

    const stillListed = await readJson(
      await jsonRequest(app, '/api/setlists', { cookieHeader }),
      setlistListEnvelope,
    );
    expect(stillListed.setlists.map((setlist) => setlist.id)).toEqual([setlistId]);
    const keptEntries = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entriesEnvelope,
    );
    expect(keptEntries.entries).toHaveLength(1);
  });
});
