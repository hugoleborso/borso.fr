import { eq, getTableName } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  holdWritesToTable,
  type LockHold,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { compositionTable } from '../compositions/compositions.schema';
import { sessionTable } from '../sessions/sessions.schema';
import { sessionSetlistTable, setlistEntryTable, setlistTable } from './setlists.schema';
import { findOrCreateAudienceChoiceSetlist } from './setlists.service';

const entrySchema = z.object({
  id: z.guid(),
  setlistId: z.guid(),
  songId: z.guid(),
  position: z.number().int(),
  lineupOverride: z.record(z.string(), z.array(z.string())).nullable(),
  energy: z.number().int().nullable(),
  keyOverride: z.string().nullable(),
  capo: z.number().int().nullable(),
  notes: z.string(),
});
const setlistEnvelope = z.object({
  setlist: z.object({ id: z.guid(), name: z.string() }),
});
const setlistSummaryListEnvelope = z.object({
  setlists: z.array(
    z.object({
      id: z.guid(),
      name: z.string(),
      songCount: z.number().int(),
      songIds: z.array(z.guid()),
      sessionIds: z.array(z.guid()),
    }),
  ),
});
const spotifyPlaylistSchema = z
  .strictObject({ id: z.string(), accountId: z.string(), exportedAt: z.string() })
  .nullable();
const exportedSetlistEnvelope = z.object({
  setlist: z.object({ spotifyPlaylist: spotifyPlaylistSchema }),
});
const exportedSetlistListEnvelope = z.object({
  setlists: z.array(z.object({ spotifyPlaylist: spotifyPlaylistSchema })),
});

function readPlaylists([detail, list]: readonly [string, string]) {
  return [
    exportedSetlistEnvelope.parse(JSON.parse(detail)).setlist.spotifyPlaylist,
    ...exportedSetlistListEnvelope
      .parse(JSON.parse(list))
      .setlists.map((setlist) => setlist.spotifyPlaylist),
  ];
}

const singleEntryEnvelope = z.object({ entry: entrySchema });
const entryListEnvelope = z.object({ entries: z.array(entrySchema) });
const sessionEnvelope = z.object({ session: z.object({ id: z.guid() }) });
const songEnvelope = z.object({ song: z.object({ id: z.guid() }) });

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

function holdSetlistRow(setlistId: string): LockHold {
  return async (transaction) =>
    await transaction
      .select({ id: setlistTable.id })
      .from(setlistTable)
      .where(eq(setlistTable.id, setlistId))
      .for('update');
}

function holdEntryRow(entryId: string): LockHold {
  return async (transaction) =>
    await transaction
      .select({ id: setlistEntryTable.id })
      .from(setlistEntryTable)
      .where(eq(setlistEntryTable.id, entryId))
      .for('update');
}

function holdSessionRow(sessionId: string): LockHold {
  return async (transaction) =>
    await transaction
      .select({ id: sessionTable.id })
      .from(sessionTable)
      .where(eq(sessionTable.id, sessionId))
      .for('update');
}

async function createPractice(
  app: Awaited<ReturnType<typeof buildAuthenticatedApp>>['app'],
  cookieHeader: string,
): Promise<string> {
  const response = await jsonRequest(app, '/api/sessions', {
    method: 'POST',
    body: { kind: 'practice', date: '2025-09-08T19:00:00Z' },
    cookieHeader,
  });
  return (await readJson(response, sessionEnvelope)).session.id;
}

async function seed(
  app: Awaited<ReturnType<typeof buildAuthenticatedApp>>['app'],
  cookieHeader: string,
): Promise<{ setlistId: string; songIds: readonly string[] }> {
  const sessionId = await createPractice(app, cookieHeader);
  const setlistResponse = await jsonRequest(app, '/api/setlists', {
    method: 'POST',
    body: { name: 'Set 1', sessionId },
    cookieHeader,
  });
  const setlistId = (await readJson(setlistResponse, setlistEnvelope)).setlist.id;
  const songIds: string[] = [];
  for (const title of ['Alpha', 'Bravo', 'Charlie']) {
    const songResponse = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: { title, status: 'idea' },
      cookieHeader,
    });
    songIds.push((await readJson(songResponse, songEnvelope)).song.id);
  }
  return { setlistId, songIds };
}

async function openChangeAndDeletion() {
  const { app, cookieHeader } = await buildAuthenticatedApp();
  const { setlistId, songIds } = await seed(app, cookieHeader);
  const [formerSongId, songId] = songIds;
  const entriesPath = `/api/setlists/${setlistId}/entries`;
  const { entry } = await readJson(
    await jsonRequest(app, entriesPath, {
      method: 'POST',
      body: { songId: formerSongId },
      cookieHeader,
    }),
    singleEntryEnvelope,
  );
  return {
    entry,
    deleteSong: async () =>
      await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader }),
    changeEntry: async () =>
      await jsonRequest(app, `${entriesPath}/${entry.id}`, {
        method: 'PUT',
        body: { songId },
        cookieHeader,
      }),
  };
}

async function openSetlistOfThree() {
  const { app, cookieHeader } = await buildAuthenticatedApp();
  const { setlistId, songIds } = await seed(app, cookieHeader);
  const entryIds: string[] = [];
  for (const songId of songIds) {
    const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: { songId },
      cookieHeader,
    });
    entryIds.push((await readJson(response, singleEntryEnvelope)).entry.id);
  }
  const [a = '', b = '', c = ''] = entryIds;
  const reorder = async (ordered: readonly string[], seen: readonly string[] = [a, b, c]) =>
    await jsonRequest(app, `/api/setlists/${setlistId}/reorder`, {
      method: 'PUT',
      body: { entryIds: ordered, entryIdsSeen: seen },
      cookieHeader,
    });
  const readOrder = async () =>
    (
      await readJson(
        await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
        entryListEnvelope,
      )
    ).entries.map((row) => row.id);
  const removeEntry = async (entryId: string) =>
    await jsonRequest(app, `/api/setlists/${setlistId}/entries/${entryId}`, {
      method: 'DELETE',
      cookieHeader,
    });
  return { a, b, c, reorder, readOrder, removeEntry };
}

// @FollowsBlueprint test-back-e2e
describe('setlists controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('appends entries with increasing positions', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    for (const songId of songIds) {
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
    }
    const listedEntries = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(listedEntries.entries.map((row) => row.position)).toEqual([0, 1, 2]);
  });

  it('reorders entries via PUT /reorder', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const entryIds: string[] = [];
    for (const songId of songIds) {
      const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
      entryIds.push((await readJson(response, singleEntryEnvelope)).entry.id);
    }
    const reversed = [...entryIds].reverse();
    const reorder = await jsonRequest(app, `/api/setlists/${setlistId}/reorder`, {
      method: 'PUT',
      body: { entryIds: reversed },
      cookieHeader,
    });
    expect(reorder.status).toBe(200);
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => row.id)).toEqual(reversed);
  });

  it('applies an order to a setlist whose songs changed meanwhile, and answers the order it wrote', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const entryIds: string[] = [];
    for (const songId of songIds) {
      const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
      entryIds.push((await readJson(response, singleEntryEnvelope)).entry.id);
    }
    const [first, second, addedMeanwhile] = entryIds;
    const reorder = await jsonRequest(app, `/api/setlists/${setlistId}/reorder`, {
      method: 'PUT',
      body: { entryIds: [UNKNOWN_ID, second, first] },
      cookieHeader,
    });
    expect(reorder.status).toBe(200);
    const merged = [second, addedMeanwhile, first];
    expect(await reorder.json()).toEqual({ id: setlistId, entryIds: merged });
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => [row.id, row.position])).toEqual(
      merged.map((id, position) => [id, position]),
    );
  });

  it('compacts positions after a delete', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const ids: string[] = [];
    for (const songId of songIds) {
      const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
      ids.push((await readJson(response, singleEntryEnvelope)).entry.id);
    }
    await jsonRequest(app, `/api/setlists/${setlistId}/entries/${ids[1]}`, {
      method: 'DELETE',
      cookieHeader,
    });
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => row.position)).toEqual([0, 1]);
  });

  it('gives each of two entries appended at the same moment a position of its own', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const appended = await Promise.all(
      songIds.map(
        async (songId) =>
          await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
            method: 'POST',
            body: { songId },
            cookieHeader,
          }),
      ),
    );
    expect(appended.map((response) => response.status)).toEqual([201, 201, 201]);
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => row.position)).toEqual([0, 1, 2]);
  });

  describe('two members order one setlist', () => {
    it('refuses the later of two different orders, whichever arrives first, and leaves the stored order', async () => {
      for (const isAdaFirst of [true, false]) {
        const { a, b, c, reorder, readOrder } = await openSetlistOfThree();
        const orders = [
          [b, a, c],
          [c, b, a],
        ];
        const [first = [], second = []] = isAdaFirst ? orders : orders.toReversed();

        const earlier = await reorder(first);
        const later = await reorder(second);

        expect(earlier.status).toBe(200);
        expect(later.status).toBe(409);
        expect(await later.json()).toEqual({ error: 'change-conflict', fields: ['order'] });
        expect(await readOrder()).toEqual(first);
      }
    });

    it('refuses one of two different orders sent at the same moment, and stores the other whole', async () => {
      const { a, b, c, reorder, readOrder } = await openSetlistOfThree();
      const orders = [
        [b, a, c],
        [c, b, a],
      ];

      const answers = await Promise.all(orders.map(async (order) => await reorder(order)));

      const statuses = answers.map(({ status }) => status);
      expect(statuses.toSorted((left, right) => left - right)).toEqual([200, 409]);
      expect(await readOrder()).toEqual(orders[statuses.indexOf(200)]);
    });

    it('still merges an order with a removal made meanwhile, whichever arrives first', async () => {
      const removedFirst = await openSetlistOfThree();
      await removedFirst.removeEntry(removedFirst.c);
      const ordered = await removedFirst.reorder([removedFirst.b, removedFirst.a, removedFirst.c]);
      const orderedFirst = await openSetlistOfThree();
      await orderedFirst.reorder([orderedFirst.b, orderedFirst.a, orderedFirst.c]);
      await orderedFirst.removeEntry(orderedFirst.c);

      expect(ordered.status).toBe(200);
      expect(await removedFirst.readOrder()).toEqual([removedFirst.b, removedFirst.a]);
      expect(await orderedFirst.readOrder()).toEqual([orderedFirst.b, orderedFirst.a]);
    });

    it('applies as it is sent an order whose author saw the stored order', async () => {
      const { a, b, c, reorder, readOrder } = await openSetlistOfThree();
      await reorder([b, a, c]);

      const seenNow = await reorder([c, a, b], [b, a, c]);

      expect(seenNow.status).toBe(200);
      expect(await readOrder()).toEqual([c, a, b]);
    });

    it('keeps the stored order when a request repeats the order its author saw', async () => {
      const { a, b, c, reorder, readOrder } = await openSetlistOfThree();
      await reorder([b, a, c]);

      const repeated = await reorder([a, b, c]);

      expect(repeated.status).toBe(200);
      expect(await repeated.json()).toMatchObject({ entryIds: [b, a, c] });
      expect(await readOrder()).toEqual([b, a, c]);
    });
  });

  it('applies one of two reorders sent at the same moment whole, never a mix of both', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const entryIds: string[] = [];
    for (const songId of songIds) {
      const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
      entryIds.push((await readJson(response, singleEntryEnvelope)).entry.id);
    }
    const reversed = [...entryIds].reverse();
    const rotated = [...entryIds.slice(1), ...entryIds.slice(0, 1)];
    const reorders = await Promise.all(
      [reversed, rotated].map(
        async (order) =>
          await jsonRequest(app, `/api/setlists/${setlistId}/reorder`, {
            method: 'PUT',
            body: { entryIds: order },
            cookieHeader,
          }),
      ),
    );
    expect(reorders.map((response) => response.status)).toEqual([200, 200]);
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => row.position)).toEqual([0, 1, 2]);
    expect([reversed, rotated]).toContainEqual(after.entries.map((row) => row.id));
  });

  it('keeps positions distinct when an append and a reorder land at the same moment', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const [firstSongId, secondSongId, thirdSongId] = songIds;
    const entryIds: string[] = [];
    for (const songId of [firstSongId, secondSongId]) {
      const response = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId },
        cookieHeader,
      });
      entryIds.push((await readJson(response, singleEntryEnvelope)).entry.id);
    }
    await Promise.all([
      jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId: thirdSongId },
        cookieHeader,
      }),
      jsonRequest(app, `/api/setlists/${setlistId}/reorder`, {
        method: 'PUT',
        body: { entryIds: [...entryIds].reverse() },
        cookieHeader,
      }),
    ]);
    const after = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entryListEnvelope,
    );
    expect(after.entries.map((row) => row.position)).toEqual([0, 1, 2]);
  });

  it('updates an entry partially', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const created = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId: songIds[0] },
        cookieHeader,
      }),
      singleEntryEnvelope,
    );
    const update = await jsonRequest(
      app,
      `/api/setlists/${setlistId}/entries/${created.entry.id}`,
      { method: 'PUT', body: { energy: 7, capo: 2, notes: 'go!' }, cookieHeader },
    );
    expect(update.status).toBe(200);
    const updated = await readJson(update, singleEntryEnvelope);
    expect(updated.entry.energy).toBe(7);
    expect(updated.entry.capo).toBe(2);
    expect(updated.entry.notes).toBe('go!');
  });

  it('writes a lineup override on an entry and clears it again', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const memberId = crypto.randomUUID();
    const instrumentId = crypto.randomUUID();
    const created = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body: { songId: songIds[0] },
        cookieHeader,
      }),
      singleEntryEnvelope,
    );
    const withOverride = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries/${created.entry.id}`, {
        method: 'PUT',
        body: { lineupOverride: { [memberId]: [instrumentId] }, keyOverride: 'Bb' },
        cookieHeader,
      }),
      singleEntryEnvelope,
    );
    expect(withOverride.entry.lineupOverride).toEqual({ [memberId]: [instrumentId] });
    expect(withOverride.entry.keyOverride).toBe('Bb');

    const cleared = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries/${created.entry.id}`, {
        method: 'PUT',
        body: { lineupOverride: null, keyOverride: null },
        cookieHeader,
      }),
      singleEntryEnvelope,
    );
    expect(cleared.entry.lineupOverride).toBeNull();
    expect(cleared.entry.keyOverride).toBeNull();
  });

  it('carries several setlists on one session, in the order they were attached', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const sessionId = await createPractice(app, cookieHeader);
    for (const name of ['Premier set', 'Second set']) {
      const created = await jsonRequest(app, '/api/setlists', {
        method: 'POST',
        body: { name, sessionId },
        cookieHeader,
      });
      expect(created.status).toBe(201);
    }
    const listed = await readJson(
      await jsonRequest(app, `/api/setlists/by-session/${sessionId}`, { cookieHeader }),
      setlistSummaryListEnvelope,
    );
    expect(listed.setlists.map((setlist) => setlist.name)).toEqual(['Premier set', 'Second set']);
  });

  it('refuses to create a setlist on a session that does not exist', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const response = await jsonRequest(app, '/api/setlists', {
      method: 'POST',
      body: { name: 'Set 1', sessionId: '11111111-1111-1111-1111-111111111111' },
      cookieHeader,
    });
    expect(response.status).toBe(404);
  });

  it('plays one setlist in two sessions, and lists it under both', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const practiceId = await createPractice(app, cookieHeader);
    const concertId = await createPractice(app, cookieHeader);
    const created = await readJson(
      await jsonRequest(app, '/api/setlists', {
        method: 'POST',
        body: { name: 'Filage', sessionId: practiceId },
        cookieHeader,
      }),
      setlistEnvelope,
    );
    const link = await jsonRequest(app, `/api/setlists/${created.setlist.id}/sessions`, {
      method: 'POST',
      body: { sessionId: concertId },
      cookieHeader,
    });
    expect(link.status).toBe(201);
    for (const sessionId of [practiceId, concertId]) {
      const listed = await readJson(
        await jsonRequest(app, `/api/setlists/by-session/${sessionId}`, { cookieHeader }),
        setlistSummaryListEnvelope,
      );
      expect(listed.setlists.map((setlist) => setlist.id)).toEqual([created.setlist.id]);
    }
  });

  it('gives two setlists joining one session at the same moment a position each', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const sessionId = await createPractice(app, cookieHeader);
    const loose = await readJson(
      await jsonRequest(app, '/api/setlists', {
        method: 'POST',
        body: { name: 'Rappel', sessionId: null },
        cookieHeader,
      }),
      setlistEnvelope,
    );
    const answers = await runWithWritesToTableHeld(
      'session_setlist',
      2,
      async () =>
        await Promise.all([
          jsonRequest(app, '/api/setlists', {
            method: 'POST',
            body: { name: 'Filage', sessionId },
            cookieHeader,
          }),
          jsonRequest(app, `/api/setlists/${loose.setlist.id}/sessions`, {
            method: 'POST',
            body: { sessionId },
            cookieHeader,
          }),
        ]),
    );
    expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
    const links = await testDatabase().select().from(sessionSetlistTable);
    expect(links.map((link) => link.position).toSorted((first, second) => first - second)).toEqual([
      0, 1,
    ]);
  });

  it('leaves no link behind when the session is deleted while a setlist joins it', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const sessionId = await createPractice(app, cookieHeader);
    const [, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable(getTableName(setlistTable)),
      async () =>
        await jsonRequest(app, '/api/setlists', {
          method: 'POST',
          body: { name: 'Filage', sessionId },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/sessions/${sessionId}`, { method: 'DELETE', cookieHeader }),
    );
    expect(deletion.status).toBe(200);
    expect(await testDatabase().select().from(sessionSetlistTable)).toEqual([]);
  });

  it('detaches a setlist from one session and leaves it in the other', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId } = await seed(app, cookieHeader);
    const otherSessionId = await createPractice(app, cookieHeader);
    await jsonRequest(app, `/api/setlists/${setlistId}/sessions`, {
      method: 'POST',
      body: { sessionId: otherSessionId },
      cookieHeader,
    });
    const detached = await jsonRequest(
      app,
      `/api/setlists/${setlistId}/sessions/${otherSessionId}`,
      { method: 'DELETE', cookieHeader },
    );
    expect(detached.status).toBe(200);
    const listed = await readJson(
      await jsonRequest(app, `/api/setlists/by-session/${otherSessionId}`, { cookieHeader }),
      setlistSummaryListEnvelope,
    );
    expect(listed.setlists).toEqual([]);
    const stillListed = await readJson(
      await jsonRequest(app, '/api/setlists', { cookieHeader }),
      setlistSummaryListEnvelope,
    );
    expect(stillListed.setlists.map((setlist) => setlist.id)).toEqual([setlistId]);
  });

  it('refuses to attach a setlist to a session that does not exist, or an unknown setlist, and writes no link', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId } = await seed(app, cookieHeader);
    const sessionId = await createPractice(app, cookieHeader);
    const linksBefore = await testDatabase().select().from(sessionSetlistTable);

    const toUnknownSession = await jsonRequest(app, `/api/setlists/${setlistId}/sessions`, {
      method: 'POST',
      body: { sessionId: UNKNOWN_ID },
      cookieHeader,
    });
    const ofUnknownSetlist = await jsonRequest(app, `/api/setlists/${UNKNOWN_ID}/sessions`, {
      method: 'POST',
      body: { sessionId },
      cookieHeader,
    });

    expect([toUnknownSession.status, ofUnknownSetlist.status]).toEqual([404, 404]);
    expect(await testDatabase().select().from(sessionSetlistTable)).toEqual(linksBefore);
  });

  it('finds an audience-choice setlist made before it took the concert id, by its link, and makes no second one', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const concertId = (
      await readJson(
        await jsonRequest(app, '/api/sessions', {
          method: 'POST',
          body: {
            kind: 'concert',
            date: '2025-09-13T18:30:00Z',
            venue: 'Le Petit Bain',
            capacity: 80,
            friendsCountPerMember: {},
          },
          cookieHeader,
        }),
        sessionEnvelope,
      )
    ).session.id;
    const [legacy] = await testDatabase()
      .insert(setlistTable)
      .values({ name: 'Audience choice', kind: 'audience_choice', status: 'voting' })
      .returning({ id: setlistTable.id });
    const legacyId = legacy?.id ?? '';
    await testDatabase()
      .insert(sessionSetlistTable)
      .values({ sessionId: concertId, setlistId: legacyId, position: 0 });

    const found = await findOrCreateAudienceChoiceSetlist(concertId);

    expect(legacyId).not.toBe(concertId);
    expect(found?.id).toBe(legacyId);
    expect(await testDatabase().select({ id: setlistTable.id }).from(setlistTable)).toEqual([
      { id: legacyId },
    ]);
  });

  it('answers 404 when detaching a setlist the session does not carry', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId } = await seed(app, cookieHeader);
    const otherSessionId = await createPractice(app, cookieHeader);
    const response = await jsonRequest(
      app,
      `/api/setlists/${setlistId}/sessions/${otherSessionId}`,
      { method: 'DELETE', cookieHeader },
    );
    expect(response.status).toBe(404);
  });

  it('lists every setlist with its song count, its songs and the sessions playing it', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: { songId: songIds[0] },
      cookieHeader,
    });
    const listed = await readJson(
      await jsonRequest(app, '/api/setlists', { cookieHeader }),
      setlistSummaryListEnvelope,
    );
    expect(listed.setlists).toHaveLength(1);
    expect(listed.setlists[0]?.songCount).toBe(1);
    expect(listed.setlists[0]?.songIds).toEqual([songIds[0]]);
    expect(listed.setlists[0]?.sessionIds).toHaveLength(1);
  });

  it('shows the Spotify playlist of an exported setlist in every read, and never the claim', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId } = await seed(app, cookieHeader);
    const readBodies = async (): Promise<readonly [string, string]> => {
      const detail = await jsonRequest(app, `/api/setlists/${setlistId}`, { cookieHeader });
      const list = await jsonRequest(app, '/api/setlists', { cookieHeader });
      return [await detail.text(), await list.text()];
    };
    const exportedAt = new Date('2026-12-26T10:00:00.000Z');

    await testDatabase()
      .update(setlistTable)
      .set({ spotifyPlaylistClaimedAt: exportedAt })
      .where(eq(setlistTable.id, setlistId));
    const claimedBodies = await readBodies();
    await testDatabase()
      .update(setlistTable)
      .set({
        spotifyPlaylistId: 'playlist-1',
        spotifyPlaylistAccountId: 'account-1',
        spotifyPlaylistExportedAt: exportedAt,
      })
      .where(eq(setlistTable.id, setlistId));
    const exportedBodies = await readBodies();

    expect(readPlaylists(claimedBodies)).toEqual([null, null]);
    const playlist = {
      id: 'playlist-1',
      accountId: 'account-1',
      exportedAt: exportedAt.toISOString(),
    };
    expect(readPlaylists(exportedBodies)).toEqual([playlist, playlist]);
    expect([...claimedBodies, ...exportedBodies].join('\n').toLowerCase()).not.toContain('claimed');
  });

  it('renames a setlist', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId } = await seed(app, cookieHeader);
    const renamed = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}`, {
        method: 'PUT',
        body: { name: 'Rappel' },
        cookieHeader,
      }),
      setlistEnvelope,
    );
    expect(renamed.setlist.name).toBe('Rappel');
  });

  it('deletes a setlist with its entries and its links', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: { songId: songIds[0] },
      cookieHeader,
    });
    const deleted = await jsonRequest(app, `/api/setlists/${setlistId}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect(deleted.status).toBe(200);
    const listed = await readJson(
      await jsonRequest(app, '/api/setlists', { cookieHeader }),
      setlistSummaryListEnvelope,
    );
    expect(listed.setlists).toEqual([]);
    const gone = await jsonRequest(app, `/api/setlists/${setlistId}`, { cookieHeader });
    expect(gone.status).toBe(404);
  });

  it('answers 404 when writing the entries of a setlist that does not exist', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { songIds } = await seed(app, cookieHeader);
    const append = await jsonRequest(app, `/api/setlists/${UNKNOWN_ID}/entries`, {
      method: 'POST',
      body: { songId: songIds[0] },
      cookieHeader,
    });
    const reorder = await jsonRequest(app, `/api/setlists/${UNKNOWN_ID}/reorder`, {
      method: 'PUT',
      body: { entryIds: [UNKNOWN_ID] },
      cookieHeader,
    });
    const removal = await jsonRequest(app, `/api/setlists/${UNKNOWN_ID}/entries/${UNKNOWN_ID}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect([append.status, reorder.status, removal.status]).toEqual([404, 404, 404]);
    expect(await testDatabase().select().from(setlistEntryTable)).toEqual([]);
  });

  it('answers 404 song-not-found to an entry added with or changed to a song that is gone', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const entriesPath = `/api/setlists/${setlistId}/entries`;
    const { entry } = await readJson(
      await jsonRequest(app, entriesPath, {
        method: 'POST',
        body: { songId: songIds[0] },
        cookieHeader,
      }),
      singleEntryEnvelope,
    );
    const body = { songId: UNKNOWN_ID };
    const append = await jsonRequest(app, entriesPath, { method: 'POST', body, cookieHeader });
    const change = await jsonRequest(app, `${entriesPath}/${entry.id}`, {
      method: 'PUT',
      body,
      cookieHeader,
    });
    expect([append.status, await append.json()]).toEqual([404, { error: 'song-not-found' }]);
    expect([change.status, await change.json()]).toEqual([404, { error: 'song-not-found' }]);
  });

  it('refuses to change an entry to a song being deleted, and keeps its former song', async () => {
    const { entry, deleteSong, changeEntry } = await openChangeAndDeletion();
    const [deletion, change] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable(getTableName(compositionTable)),
      deleteSong,
      changeEntry,
    );
    expect([deletion.status, change.status]).toEqual([200, 404]);
    expect(await testDatabase().select().from(setlistEntryTable)).toMatchObject([
      { id: entry.id, songId: entry.songId },
    ]);
  });

  it('deletes an entry with the song it was just changed to', async () => {
    const { entry, deleteSong, changeEntry } = await openChangeAndDeletion();
    const [change, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdEntryRow(entry.id),
      changeEntry,
      deleteSong,
    );
    expect([change.status, deletion.status]).toEqual([200, 200]);
    expect(await testDatabase().select().from(setlistEntryTable)).toEqual([]);
  });

  it('refuses an entry for a setlist deleted while the entry was being written', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const { setlistId, songIds } = await seed(app, cookieHeader);
    const [deletion, append] = await runSecondWhileFirstWaitsOnHold(
      holdSetlistRow(setlistId),
      async () =>
        await jsonRequest(app, `/api/setlists/${setlistId}`, { method: 'DELETE', cookieHeader }),
      async () =>
        await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
          method: 'POST',
          body: { songId: songIds[0] },
          cookieHeader,
        }),
    );
    expect(deletion.status).toBe(200);
    expect(append.status).toBe(404);
    expect(await testDatabase().select().from(setlistEntryTable)).toEqual([]);
  });

  it('leaves no link to a setlist deleted while it was joining a session', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const sessionId = await createPractice(app, cookieHeader);
    const loose = await readJson(
      await jsonRequest(app, '/api/setlists', {
        method: 'POST',
        body: { name: 'Rappel', sessionId: null },
        cookieHeader,
      }),
      setlistEnvelope,
    );
    const [, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdSessionRow(sessionId),
      async () =>
        await jsonRequest(app, `/api/setlists/${loose.setlist.id}/sessions`, {
          method: 'POST',
          body: { sessionId },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/setlists/${loose.setlist.id}`, {
          method: 'DELETE',
          cookieHeader,
        }),
    );
    expect(deletion.status).toBe(200);
    expect(await testDatabase().select().from(sessionSetlistTable)).toEqual([]);
  });
});
