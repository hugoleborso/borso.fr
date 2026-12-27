import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { INSTRUMENT_ICONS } from '@domain/instrument.core';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  abortCommitsWritingTable,
  type LockHold,
  runSecondWhileFirstWaitsOnHold,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { createInspiration, listInspirations } from '../../../test/sketch-utils';
import { instrumentTable } from '../instruments/instruments.schema';
import { memberInstrumentTable, memberTable } from './members.schema';

const memberSchema = z.object({
  id: z.guid(),
  firstName: z.string(),
  color: z.string(),
  avatarS3Key: z.string().nullable(),
});
const singleMemberEnvelope = z.object({ member: memberSchema });
const memberListEnvelope = z.object({ members: z.array(memberSchema) });

const instrumentSchema = z.object({
  id: z.guid(),
  name: z.string(),
  family: z.enum(['harmonic', 'percussive', 'vocal', 'other']),
  icon: z.enum(INSTRUMENT_ICONS),
  position: z.number().int(),
});
const singleInstrumentEnvelope = z.object({ instrument: instrumentSchema });
const instrumentListEnvelope = z.object({ instruments: z.array(instrumentSchema) });
const assignmentResponseSchema = z.object({
  id: z.guid(),
  instrumentIds: z.array(z.guid()),
});

const holdEveryReadOfInstruments: LockHold = async (transaction) =>
  await transaction.execute(sql`LOCK TABLE ${instrumentTable} IN ACCESS EXCLUSIVE MODE`);

function holdMemberRow(memberId: string): LockHold {
  return async (transaction) =>
    await transaction
      .select({ id: memberTable.id })
      .from(memberTable)
      .where(eq(memberTable.id, memberId))
      .for('update');
}

async function createInstrument(
  app: Awaited<ReturnType<typeof buildAuthenticatedApp>>['app'],
  cookieHeader: string,
  name: string,
  family: 'harmonic' | 'percussive' | 'vocal' | 'other',
): Promise<string> {
  const response = await jsonRequest(app, '/api/instruments', {
    method: 'POST',
    body: { name, family },
    cookieHeader,
  });
  const created = await readJson(response, singleInstrumentEnvelope);
  return created.instrument.id;
}

// @FollowsBlueprint test-back-e2e
describe('members controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('rejects every verb without a session cookie', async () => {
    const { app } = await buildAuthenticatedApp();
    const list = await jsonRequest(app, '/api/members');
    const create = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Hugo', color: '#abc' },
    });
    expect(list.status).toBe(401);
    expect(create.status).toBe(401);
  });

  it('creates, lists, updates and deletes members', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const create = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Hugo', color: '#d96f5a' },
      cookieHeader,
    });
    expect(create.status).toBe(201);
    const created = await readJson(create, singleMemberEnvelope);
    expect(created.member.firstName).toBe('Hugo');

    await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Arn', color: '#3f8e8a' },
      cookieHeader,
    });

    const list = await jsonRequest(app, '/api/members', { cookieHeader });
    const listed = await readJson(list, memberListEnvelope);
    expect(listed.members.map((row) => row.firstName)).toEqual(['Arn', 'Hugo', 'Tester']);

    const update = await jsonRequest(app, `/api/members/${created.member.id}`, {
      method: 'PUT',
      body: { firstName: 'Hugo L.', color: '#c79b3e' },
      cookieHeader,
    });
    expect(update.status).toBe(200);
    const updated = await readJson(update, singleMemberEnvelope);
    expect(updated.member.firstName).toBe('Hugo L.');

    const remove = await jsonRequest(app, `/api/members/${created.member.id}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect(remove.status).toBe(200);
  });

  it('keeps a member colour through a rename and through the members added after them', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const created = await readJson(
      await jsonRequest(app, '/api/members', {
        method: 'POST',
        body: { firstName: 'Hugo', color: '#d96f5a' },
        cookieHeader,
      }),
      singleMemberEnvelope,
    );

    await jsonRequest(app, `/api/members/${created.member.id}`, {
      method: 'PUT',
      body: { firstName: 'Hugo L.' },
      cookieHeader,
    });
    for (const firstName of ['Arn', 'Lea', 'Marc']) {
      await jsonRequest(app, '/api/members', { method: 'POST', body: { firstName }, cookieHeader });
    }

    const listed = await readJson(
      await jsonRequest(app, '/api/members', { cookieHeader }),
      memberListEnvelope,
    );
    expect(listed.members.find((row) => row.id === created.member.id)?.color).toBe('#d96f5a');
  });

  it('rejects hex colors that do not match the pattern', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const response = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Hugo', color: 'rebeccapurple' },
      cookieHeader,
    });
    expect(response.status).toBe(400);
  });

  it('rejects an update with an empty body with 400', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const create = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Emma', color: '#7a8f5a' },
      cookieHeader,
    });
    const created = await readJson(create, singleMemberEnvelope);
    const response = await jsonRequest(app, `/api/members/${created.member.id}`, {
      method: 'PUT',
      body: {},
      cookieHeader,
    });
    expect(response.status).toBe(400);
  });

  it('assigns instruments to a member, reads them back, and clears the previous rows when the assignment is replaced', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Gui', color: '#7b5786' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
    const bassId = await createInstrument(app, cookieHeader, 'Bass', 'harmonic');
    await createInstrument(app, cookieHeader, 'Drums', 'percussive');

    const assignment = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      method: 'PUT',
      body: { instrumentIds: [guitarId, bassId] },
      cookieHeader,
    });
    expect(assignment.status).toBe(200);
    const assigned = await readJson(assignment, assignmentResponseSchema);
    expect(assigned.instrumentIds).toHaveLength(2);

    const list = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      cookieHeader,
    });
    const listed = await readJson(list, instrumentListEnvelope);
    expect(listed.instruments.map((row) => row.name)).toEqual(['Bass', 'Guitar']);

    const replace = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      method: 'PUT',
      body: { instrumentIds: [bassId] },
      cookieHeader,
    });
    expect(replace.status).toBe(200);
    const listAfterReplace = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      cookieHeader,
    });
    const remaining = await readJson(listAfterReplace, instrumentListEnvelope);
    expect(remaining.instruments.map((row) => row.name)).toEqual(['Bass']);
  });

  it('keeps the instrument each of two members gave one member, and the one each took away, whichever arrives first', async () => {
    for (const isAdaFirst of [true, false]) {
      await truncateAllTables(testDatabase());
      const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
      const guitar = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
      const bass = await createInstrument(app, cookieHeader, 'Bass', 'harmonic');
      const drums = await createInstrument(app, cookieHeader, 'Drums', 'percussive');
      const voice = await createInstrument(app, cookieHeader, 'Voice', 'vocal');
      const assign = async (instrumentIds: readonly string[], instrumentIdsSeen?: string[]) =>
        await jsonRequest(app, `/api/members/${memberId}/instruments`, {
          method: 'PUT',
          body: { instrumentIds, instrumentIdsSeen },
          cookieHeader,
        });
      await assign([guitar, bass]);
      const seen = [guitar, bass];
      const changes = [
        [guitar, bass, drums],
        [bass, voice],
      ];
      const [first = [], second = []] = isAdaFirst ? changes : changes.toReversed();

      await assign(first, seen);
      const later = await assign(second, seen);

      const merged = await readJson(later, assignmentResponseSchema);
      const listed = await readJson(
        await jsonRequest(app, `/api/members/${memberId}/instruments`, { cookieHeader }),
        instrumentListEnvelope,
      );
      expect(merged.instrumentIds.toSorted()).toEqual([bass, drums, voice].toSorted());
      expect(listed.instruments.map((row) => row.name)).toEqual(['Bass', 'Drums', 'Voice']);
    }
  });

  it('keeps the instrument each of two members gave one member at the same moment, and the one each took away', async () => {
    const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
    const guitar = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
    const bass = await createInstrument(app, cookieHeader, 'Bass', 'harmonic');
    const drums = await createInstrument(app, cookieHeader, 'Drums', 'percussive');
    const voice = await createInstrument(app, cookieHeader, 'Voice', 'vocal');
    const assign = async (instrumentIds: readonly string[], instrumentIdsSeen?: string[]) =>
      await jsonRequest(app, `/api/members/${memberId}/instruments`, {
        method: 'PUT',
        body: { instrumentIds, instrumentIdsSeen },
        cookieHeader,
      });
    await assign([guitar, bass]);
    const seen = [guitar, bass];

    const answers = await Promise.all([
      assign([guitar, bass, drums], seen),
      assign([bass, voice], seen),
    ]);

    expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    const listed = await readJson(
      await jsonRequest(app, `/api/members/${memberId}/instruments`, { cookieHeader }),
      instrumentListEnvelope,
    );
    expect(listed.instruments.map((row) => row.name)).toEqual(['Bass', 'Drums', 'Voice']);
  });

  it('rejects an assignment that references an unknown instrument', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Cosyn', color: '#7a8f5a' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const response = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      method: 'PUT',
      body: { instrumentIds: ['00000000-0000-0000-0000-000000000000'] },
      cookieHeader,
    });
    expect(response.status).toBe(400);
    expect(await testDatabase().select().from(memberInstrumentTable)).toEqual([]);
  });

  it('returns 404 on an assignment for a missing member', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const response = await jsonRequest(
      app,
      '/api/members/00000000-0000-0000-0000-000000000000/instruments',
      { method: 'PUT', body: { instrumentIds: [] }, cookieHeader },
    );
    expect(response.status).toBe(404);
  });

  it('writes no instrument rows for a member deleted while the assignment was being checked', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Gui', color: '#7b5786' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');

    const [, removal] = await runSecondWhileFirstWaitsOnHold(
      holdEveryReadOfInstruments,
      async () =>
        await jsonRequest(app, `/api/members/${memberId}/instruments`, {
          method: 'PUT',
          body: { instrumentIds: [guitarId] },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/members/${memberId}`, { method: 'DELETE', cookieHeader }),
    );
    expect(removal.status).toBe(200);
    expect(await testDatabase().select().from(memberInstrumentTable)).toEqual([]);
  });

  it('scrubs the member from every song default lineup and setlist entry override on delete', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();

    const targetMemberId = (
      await readJson(
        await jsonRequest(app, '/api/members', {
          method: 'POST',
          body: { firstName: 'Pauline', color: '#7a8f5a' },
          cookieHeader,
        }),
        singleMemberEnvelope,
      )
    ).member.id;
    const keepMemberId = (
      await readJson(
        await jsonRequest(app, '/api/members', {
          method: 'POST',
          body: { firstName: 'Hugo', color: '#d96f5a' },
          cookieHeader,
        }),
        singleMemberEnvelope,
      )
    ).member.id;

    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
    const bassId = await createInstrument(app, cookieHeader, 'Bass', 'harmonic');

    const songResponse = await jsonRequest(app, '/api/songs', {
      method: 'POST',
      body: {
        title: 'Cascade Test',
        status: 'idea',
        defaultLineup: { [targetMemberId]: [bassId], [keepMemberId]: [guitarId] },
      },
      cookieHeader,
    });
    const songId = (await readJson(songResponse, z.object({ song: z.object({ id: z.guid() }) })))
      .song.id;

    const sessionResponse = await jsonRequest(app, '/api/sessions', {
      method: 'POST',
      body: { kind: 'practice', date: '2026-09-08T19:00:00Z' },
      cookieHeader,
    });
    const sessionId = (
      await readJson(sessionResponse, z.object({ session: z.object({ id: z.guid() }) }))
    ).session.id;

    const setlistResponse = await jsonRequest(app, '/api/setlists', {
      method: 'POST',
      body: { sessionId },
      cookieHeader,
    });
    const setlistId = (
      await readJson(setlistResponse, z.object({ setlist: z.object({ id: z.guid() }) }))
    ).setlist.id;

    const entryResponse = await jsonRequest(app, `/api/setlists/${setlistId}/entries`, {
      method: 'POST',
      body: {
        songId,
        lineupOverride: { [targetMemberId]: [guitarId], [keepMemberId]: [bassId] },
      },
      cookieHeader,
    });
    const entryId = (await readJson(entryResponse, z.object({ entry: z.object({ id: z.guid() }) })))
      .entry.id;

    const deletion = await jsonRequest(app, `/api/members/${targetMemberId}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect(deletion.status).toBe(200);

    const songAfter = await readJson(
      await jsonRequest(app, `/api/songs/${songId}`, { cookieHeader }),
      z.object({
        song: z.object({
          id: z.guid(),
          defaultLineup: z.record(z.string(), z.array(z.string())),
        }),
      }),
    );
    expect(songAfter.song.defaultLineup).toEqual({ [keepMemberId]: [guitarId] });

    const entriesAfter = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      z.object({
        entries: z.array(
          z.object({
            id: z.guid(),
            lineupOverride: z.record(z.string(), z.array(z.string())).nullable(),
          }),
        ),
      }),
    );
    const updatedEntry = entriesAfter.entries.find((row) => row.id === entryId);
    expect(updatedEntry?.lineupOverride).toEqual({ [keepMemberId]: [bassId] });
  });

  it('leaves no link to an instrument deleted while it was being assigned', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Gui', color: '#7b5786' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');

    const [, removal] = await runSecondWhileFirstWaitsOnHold(
      holdMemberRow(memberId),
      async () =>
        await jsonRequest(app, `/api/members/${memberId}/instruments`, {
          method: 'PUT',
          body: { instrumentIds: [guitarId] },
          cookieHeader,
        }),
      async () =>
        await jsonRequest(app, `/api/instruments/${guitarId}`, { method: 'DELETE', cookieHeader }),
    );
    expect(removal.status).toBe(200);
    expect(await testDatabase().select().from(memberInstrumentTable)).toEqual([]);
  });

  it('removes the links of a deleted instrument from every member who played it', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Gui', color: '#7b5786' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
    const voiceId = await createInstrument(app, cookieHeader, 'Voice', 'vocal');
    await jsonRequest(app, `/api/members/${memberId}/instruments`, {
      method: 'PUT',
      body: { instrumentIds: [guitarId, voiceId] },
      cookieHeader,
    });

    await jsonRequest(app, `/api/instruments/${guitarId}`, { method: 'DELETE', cookieHeader });

    const links = await testDatabase()
      .select({ instrumentId: memberInstrumentTable.instrumentId })
      .from(memberInstrumentTable);
    expect(links).toEqual([{ instrumentId: voiceId }]);
  });

  it('assigns the instruments once when the first commit loses a conflict on the claimed member', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const memberCreate = await jsonRequest(app, '/api/members', {
      method: 'POST',
      body: { firstName: 'Gui', color: '#7b5786' },
      cookieHeader,
    });
    const memberId = (await readJson(memberCreate, singleMemberEnvelope)).member.id;
    const guitarId = await createInstrument(app, cookieHeader, 'Guitar', 'harmonic');
    const removeSimulatedConflict = await abortCommitsWritingTable('member', 1);
    try {
      const assignment = await jsonRequest(app, `/api/members/${memberId}/instruments`, {
        method: 'PUT',
        body: { instrumentIds: [guitarId] },
        cookieHeader,
      });
      expect(assignment.status).toBe(200);
    } finally {
      await removeSimulatedConflict();
    }
    const links = await testDatabase()
      .select({ instrumentId: memberInstrumentTable.instrumentId })
      .from(memberInstrumentTable);
    expect(links).toEqual([{ instrumentId: guitarId }]);
  });

  it('keeps the inspirations of a deleted member with no author', async () => {
    const author = await buildAuthenticatedApp('Emma');
    const otherMember = await buildAuthenticatedApp('Thomas');
    const inspirationId = await createInspiration(author);

    const response = await jsonRequest(otherMember.app, `/api/members/${author.memberId}`, {
      method: 'DELETE',
      cookieHeader: otherMember.cookieHeader,
    });

    expect(response.status).toBe(200);
    expect(await listInspirations(otherMember)).toEqual([
      expect.objectContaining({ id: inspirationId, authorMemberId: null, authorName: null }),
    ]);
  });
});
