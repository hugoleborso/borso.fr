import { eq, getTableName } from 'drizzle-orm';
import type { Hono } from 'hono';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildAuthenticatedApp,
  createMemberDirectly,
  giveMemberCredentials,
  loginAsMember,
  extractSessionCookie,
  jsonRequest,
  readJson,
  SESSION_COOKIE_NAME,
} from '../../../test/auth-utils';
import {
  holdWritesToTable,
  runSecondWhileFirstWaitsOnHold,
  runWhileWaitingOnHold,
  runWithWritesToTableHeld,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { compositionTable } from '../compositions/compositions.schema';
import { setlistEntryTable, setlistTable, setlistVoteTable } from './setlists.schema';

const boardSchema = z.object({
  status: z.enum(['voting', 'locked']),
  lastScoredAt: z.string().nullable(),
  targetSongCount: z.number().nullable(),
  budget: z.object({ total: z.number(), spent: z.number(), remaining: z.number() }),
  tallies: z.array(
    z.object({
      songId: z.string(),
      points: z.number(),
      voterCount: z.number(),
      pointsByMember: z.record(z.string(), z.number()),
    }),
  ),
});

const setlistSchema = z.object({ setlist: z.object({ id: z.string() }) });
const songSchema = z.object({ song: z.object({ id: z.string() }) });
const proposalSchema = z.object({ tallies: z.array(z.object({ songId: z.string() })) });
const entriesSchema = z.object({ entries: z.array(z.object({ songId: z.string() })) });

async function createSong(app: Hono, cookieHeader: string, title: string): Promise<string> {
  const response = await jsonRequest(app, '/api/songs', {
    method: 'POST',
    body: { title, artist: '', status: 'wip' },
    cookieHeader,
  });
  const created = await readJson(response, songSchema);
  return created.song.id;
}

async function createVotingSetlist(
  app: Hono,
  cookieHeader: string,
  targetSongCount: number,
): Promise<string> {
  const response = await jsonRequest(app, '/api/setlists', {
    method: 'POST',
    body: { name: 'Prochain concert' },
    cookieHeader,
  });
  const created = await readJson(response, setlistSchema);
  await jsonRequest(app, `/api/setlists/${created.setlist.id}/vote-status`, {
    method: 'PUT',
    body: { status: 'voting', targetSongCount },
    cookieHeader,
  });
  return created.setlist.id;
}

async function score(
  app: Hono,
  cookieHeader: string,
  setlistId: string,
  songId: string,
  points: number,
): Promise<Response> {
  return jsonRequest(app, `/api/setlists/${setlistId}/votes/${songId}`, {
    method: 'PUT',
    body: { points },
    cookieHeader,
  });
}

const itemsSchema = z.object({
  entries: z.array(z.looseObject({ id: z.guid(), songId: z.guid() })),
});
const breaksSchema = z.object({
  breaks: z.array(z.object({ id: z.guid(), label: z.string(), position: z.number() })),
});
const entryIdSchema = z.object({ entry: z.object({ id: z.guid() }) });
const breakIdSchema = z.object({ setlistBreak: z.object({ id: z.guid() }) });
const CONFLICT_STATUS = 409;

async function openVoteOverTwoSongs() {
  const { app, cookieHeader } = await buildAuthenticatedApp();
  const setlistId = await createVotingSetlist(app, cookieHeader, 2);
  const path = `/api/setlists/${setlistId}`;
  const ask = async (
    route: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
    body?: object,
  ): Promise<Response> =>
    await jsonRequest(app, `${path}${route}`, { method, cookieHeader, ...(body && { body }) });
  const addSong = async (title: string) => {
    const songId = await createSong(app, cookieHeader, title);
    const added = await ask('/entries', 'POST', { songId });
    return { songId, entryId: (await readJson(added, entryIdSchema)).entry.id };
  };
  const addBreak = async (afterEntryId: string, label: string): Promise<string> => {
    const added = await ask('/breaks', 'POST', { afterEntryId, label });
    return (await readJson(added, breakIdSchema)).setlistBreak.id;
  };
  const opener = await addSong('Opener');
  const closer = await addSong('Closer');
  const pauseId = await addBreak(opener.entryId, 'Bar');
  const scoredId = await createSong(app, cookieHeader, 'Scored');
  await score(app, cookieHeader, setlistId, scoredId, 3);
  const readItems = async () => {
    const { entries } = await readJson(await ask('/entries'), itemsSchema);
    const { breaks } = await readJson(await ask('/breaks'), breaksSchema);
    return [...entries, ...breaks].toSorted(
      (left, right) => Number(left.position) - Number(right.position),
    );
  };
  return {
    opener,
    closer,
    pauseId,
    scoredId,
    ask,
    addSong,
    addBreak,
    readItems,
    close: async (itemsSeen: readonly object[], songIds: readonly string[] = [scoredId]) =>
      await ask('/close', 'POST', { songIds, itemsSeen }),
    readRun: async () => {
      const runningOrder = await readItems();
      return runningOrder.map((item) => ('songId' in item ? item.songId : item.label));
    },
    readPositions: async () => (await readItems()).map(({ position }) => position),
    readStatus: async () => (await readJson(await ask('/votes'), boardSchema)).status,
  };
}

type OpenedVote = Awaited<ReturnType<typeof openVoteOverTwoSongs>>;

// @FollowsBlueprint test-back-e2e
describe('setlist voting (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('reads a setlist that was never voted on as locked, with no number of songs', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const response = await jsonRequest(app, '/api/setlists', {
      method: 'POST',
      body: { name: 'Ancienne' },
      cookieHeader,
    });
    const created = await readJson(response, setlistSchema);
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${created.setlist.id}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board).toMatchObject({ status: 'locked', targetSongCount: null });
  });

  it('opens a vote, scores songs and reports the budget that is left', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');

    expect((await score(app, cookieHeader, setlistId, songId, 3)).status).toBe(200);
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.budget).toEqual({ total: 6, spent: 3, remaining: 3 });
    expect(board.tallies[0]?.points).toBe(3);
  });

  it('refuses a score beyond the budget and says what is left', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 1);
    const first = await createSong(app, cookieHeader, 'Première');
    const second = await createSong(app, cookieHeader, 'Deuxième');

    await score(app, cookieHeader, setlistId, first, 3);
    const refused = await score(app, cookieHeader, setlistId, second, 1);
    expect(refused.status).toBe(409);
    const body = await readJson(refused, z.object({ error: z.string() }));
    expect(body.error).toBe('budget-exhausted');
  });

  it('refuses one of two scores sent at the same moment that pass the budget together', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 1);
    const first = await createSong(app, cookieHeader, 'Première');
    const second = await createSong(app, cookieHeader, 'Deuxième');

    const scored = await runWithWritesToTableHeld(
      getTableName(setlistVoteTable),
      2,
      async () =>
        await Promise.all(
          [first, second].map(
            async (songId) => await score(app, cookieHeader, setlistId, songId, 3),
          ),
        ),
    );

    expect(scored.map(({ status }) => status).toSorted((left, right) => left - right)).toEqual([
      200, 409,
    ]);
    const votes = await testDatabase().select().from(setlistVoteTable);
    expect(votes.map(({ points }) => points)).toEqual([3]);
  });

  it('takes a song back off when it is scored zero', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 1);
    const songId = await createSong(app, cookieHeader, 'Première');

    await score(app, cookieHeader, setlistId, songId, 3);
    await score(app, cookieHeader, setlistId, songId, 0);
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.tallies).toEqual([]);
    expect(board.budget.remaining).toBe(3);
  });

  it('shows every member who scored, and what they gave', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp('Ada');
    const setlistId = await createVotingSetlist(app, cookieHeader, 3);
    const songId = await createSong(app, cookieHeader, 'Partagée');
    await score(app, cookieHeader, setlistId, songId, 2);

    const graceId = await createMemberDirectly(app, 'Grace');
    await giveMemberCredentials({ memberId: graceId, username: 'grace' });
    const graceLogin = await loginAsMember(app, 'grace');
    const graceCookie = `${SESSION_COOKIE_NAME}=${extractSessionCookie(graceLogin)}`;
    await score(app, graceCookie, setlistId, songId, 3);

    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.tallies[0]?.points).toBe(5);
    expect(board.tallies[0]?.voterCount).toBe(2);
    expect(Object.keys(board.tallies[0]?.pointsByMember ?? {})).toHaveLength(2);
  });

  it('refuses a score on a setlist that is not in its voting phase', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    await jsonRequest(app, `/api/setlists/${setlistId}/vote-status`, {
      method: 'PUT',
      body: { status: 'locked' },
      cookieHeader,
    });
    expect((await score(app, cookieHeader, setlistId, songId, 1)).status).toBe(409);
  });

  it('refuses to close a vote nobody scored', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    const refused = await jsonRequest(app, `/api/setlists/${setlistId}/close`, {
      method: 'POST',
      body: { songIds: [songId] },
      cookieHeader,
    });
    expect(refused.status).toBe(409);
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.status).toBe('voting');
  });

  it('refuses to propose a closing when no song scored', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const response = await jsonRequest(app, `/api/setlists/${setlistId}/closing-proposal`, {
      cookieHeader,
    });
    expect(response.status).toBe(409);
  });

  it('proposes the top songs plus everything tied at the boundary', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 6);
    const first = await createSong(app, cookieHeader, 'Première');
    const second = await createSong(app, cookieHeader, 'Deuxième');
    const third = await createSong(app, cookieHeader, 'Troisième');
    await score(app, cookieHeader, setlistId, first, 3);
    await score(app, cookieHeader, setlistId, second, 2);
    await score(app, cookieHeader, setlistId, third, 2);

    await jsonRequest(app, `/api/setlists/${setlistId}/vote-status`, {
      method: 'PUT',
      body: { status: 'voting', targetSongCount: 2 },
      cookieHeader,
    });
    const proposal = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/closing-proposal`, { cookieHeader }),
      proposalSchema,
    );
    expect(proposal.tallies).toHaveLength(3);
  });

  it('closes a vote into an ordinary setlist, in the order it was handed', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const first = await createSong(app, cookieHeader, 'Première');
    const second = await createSong(app, cookieHeader, 'Deuxième');
    await score(app, cookieHeader, setlistId, first, 3);
    await score(app, cookieHeader, setlistId, second, 3);

    const closed = await jsonRequest(app, `/api/setlists/${setlistId}/close`, {
      method: 'POST',
      body: { songIds: [second, first] },
      cookieHeader,
    });
    expect(closed.status).toBe(200);

    const runningOrder = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      entriesSchema,
    );
    expect(runningOrder.entries.map((entry) => entry.songId)).toEqual([second, first]);

    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.status).toBe('locked');
    expect(board.tallies).toHaveLength(2);
  });

  it('applies one of two closes sent at the same moment, and refuses the other', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const first = await createSong(app, cookieHeader, 'Première');
    const second = await createSong(app, cookieHeader, 'Deuxième');
    await score(app, cookieHeader, setlistId, first, 3);
    const proposals = [[first], [second, first]];

    const closes = await runWithWritesToTableHeld(
      getTableName(setlistTable),
      proposals.length,
      async () =>
        await Promise.all(
          proposals.map(
            async (songIds) =>
              await jsonRequest(app, `/api/setlists/${setlistId}/close`, {
                method: 'POST',
                body: { songIds },
                cookieHeader,
              }),
          ),
        ),
    );

    expect(closes.map(({ status }) => status).toSorted((left, right) => left - right)).toEqual([
      200, 409,
    ]);
    const applied = proposals[closes.findIndex(({ status }) => status === 200)];
    const runningOrder = await testDatabase()
      .select()
      .from(setlistEntryTable)
      .orderBy(setlistEntryTable.position);
    expect(runningOrder.map(({ songId }) => songId)).toEqual(applied);
  });

  it('keeps the songs and the breaks added since its author looked, after the songs a close keeps', async () => {
    const vote = await openVoteOverTwoSongs();
    const itemsSeen = await vote.readItems();
    const late = await vote.addSong('Late');
    await vote.addBreak(late.entryId, 'Encore');
    const later = await vote.addSong('Later');
    await vote.ask(`/entries/${later.entryId}`, 'PUT', { notes: 'Slow' });

    const closed = await vote.close(itemsSeen);

    expect(closed.status).toBe(200);
    expect(await vote.readRun()).toEqual([vote.scoredId, late.songId, 'Encore', later.songId]);
    expect(await vote.readPositions()).toEqual([0, 1, 2, 3]);
    expect((await vote.readItems()).at(-1)).toMatchObject({ id: later.entryId, notes: 'Slow' });
    expect(await vote.readStatus()).toBe('locked');
  });

  it('keeps a break being added while the vote closes', async () => {
    const vote = await openVoteOverTwoSongs();
    const itemsSeen = await vote.readItems();
    const pauseAfter = vote.closer.entryId;

    const [added, closed] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('setlist_break'),
      async () => await vote.ask('/breaks', 'POST', { afterEntryId: pauseAfter, label: 'Encore' }),
      async () => await vote.close(itemsSeen),
    );

    expect([added.status, closed.status]).toEqual([201, 200]);
    expect(await vote.readRun()).toEqual([vote.scoredId, 'Encore']);
  });

  it.each([
    { change: 'the note', fields: ['notes'], write: { notes: 'Slow' } },
    { change: 'the key', fields: ['keyOverride'], write: { keyOverride: 'Am' } },
    { change: 'the capo', fields: ['capo'], write: { capo: 2 } },
    { change: 'the energy', fields: ['energy'], write: { energy: 4 } },
    {
      change: 'the line-up',
      fields: ['lineupOverride'],
      write: {
        lineupOverride: {
          '11111111-1111-4111-8111-111111111111': ['22222222-2222-4222-8222-222222222222'],
        },
      },
    },
  ])(
    'refuses a close over $change of a song changed since its author looked, and changes nothing',
    async ({ fields, write }) => {
      const vote = await openVoteOverTwoSongs();
      const itemsSeen = await vote.readItems();
      await vote.ask(`/entries/${vote.closer.entryId}`, 'PUT', write);
      const before = await vote.readItems();

      const refused = await vote.close(itemsSeen);

      expect(refused.status).toBe(CONFLICT_STATUS);
      expect(await refused.json()).toEqual({ error: 'change-conflict', fields });
      expect(await vote.readItems()).toEqual(before);
      expect(await vote.readStatus()).toBe('voting');
      expect((await vote.close(before)).status).toBe(200);
      expect(await vote.readRun()).toEqual([vote.scoredId]);
    },
  );

  it.each([
    {
      change: 'the song of an entry',
      fields: ['songId'],
      write: async (vote: OpenedVote) =>
        await vote.ask(`/entries/${vote.closer.entryId}`, 'PUT', { songId: vote.scoredId }),
    },
    {
      change: 'the name of a break',
      fields: ['label'],
      write: async (vote: OpenedVote) =>
        await vote.ask(`/breaks/${vote.pauseId}`, 'PUT', { label: 'Long bar' }),
    },
    {
      change: 'the order',
      fields: ['order'],
      write: async (vote: OpenedVote) =>
        await vote.ask('/reorder', 'PUT', {
          entryIds: [vote.closer.entryId, vote.opener.entryId, vote.pauseId],
        }),
    },
  ])(
    'refuses a close over $change changed since its author looked, and changes nothing',
    async ({ fields, write }) => {
      const vote = await openVoteOverTwoSongs();
      const itemsSeen = await vote.readItems();
      expect((await write(vote)).status).toBe(200);
      const before = await vote.readItems();

      const refused = await vote.close(itemsSeen);

      expect(refused.status).toBe(CONFLICT_STATUS);
      expect(await refused.json()).toEqual({ error: 'change-conflict', fields });
      expect(await vote.readItems()).toEqual(before);
      expect(await vote.readStatus()).toBe('voting');
    },
  );

  it('refuses a close when a note its author never saw is being written, and keeps the note', async () => {
    const vote = await openVoteOverTwoSongs();
    const itemsSeen = await vote.readItems();

    const refused = await runWhileWaitingOnHold(
      async (transaction) =>
        await transaction
          .update(setlistEntryTable)
          .set({ notes: 'Slow' })
          .where(eq(setlistEntryTable.id, vote.closer.entryId)),
      async () => await vote.close(itemsSeen),
      async () => await Promise.resolve(),
    );

    expect(refused.status).toBe(CONFLICT_STATUS);
    expect(await vote.readItems()).toContainEqual(
      expect.objectContaining({ id: vote.closer.entryId, notes: 'Slow' }),
    );
  });

  it('closes over a song removed since its author looked', async () => {
    const vote = await openVoteOverTwoSongs();
    const itemsSeen = await vote.readItems();
    await vote.ask(`/entries/${vote.opener.entryId}`, 'DELETE');

    expect((await vote.close(itemsSeen)).status).toBe(200);
    expect(await vote.readRun()).toEqual([vote.scoredId]);
  });

  it('applies one of two closes that saw the same setlist at the same moment, and keeps the song added since', async () => {
    const vote = await openVoteOverTwoSongs();
    const itemsSeen = await vote.readItems();
    const late = await vote.addSong('Late');
    const proposals = [[vote.scoredId], [vote.opener.songId, vote.scoredId]];

    const closes = await runWithWritesToTableHeld(
      getTableName(setlistTable),
      proposals.length,
      async () =>
        await Promise.all(proposals.map(async (songIds) => await vote.close(itemsSeen, songIds))),
    );

    const statuses = closes.map(({ status }) => status);
    expect(statuses.toSorted((left, right) => left - right)).toEqual([200, CONFLICT_STATUS]);
    const applied = proposals[statuses.indexOf(200)] ?? [];
    expect(await vote.readRun()).toEqual([...applied, late.songId]);
  });

  it('replaces the whole setlist when a close does not say what its author saw', async () => {
    const vote = await openVoteOverTwoSongs();
    await vote.addSong('Late');

    const closed = await vote.ask('/close', 'POST', { songIds: [vote.scoredId] });

    expect(closed.status).toBe(200);
    expect(await vote.readRun()).toEqual([vote.scoredId]);
  });

  it('keeps a vote closed when only its number of songs changes afterwards', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 8);
    const change = async (body: object): Promise<number> =>
      (
        await jsonRequest(app, `/api/setlists/${setlistId}/vote-status`, {
          method: 'PUT',
          body,
          cookieHeader,
        })
      ).status;
    const readBoard = async () =>
      await readJson(
        await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
        boardSchema,
      );

    expect(await change({ status: 'locked' })).toBe(200);
    expect(await change({ targetSongCount: 10 })).toBe(200);
    expect(await readBoard()).toMatchObject({ status: 'locked', targetSongCount: 10 });
    expect(await change({ status: 'voting', targetSongCount: 12 })).toBe(200);
    expect(await readBoard()).toMatchObject({ status: 'voting', targetSongCount: 12 });
  });

  it('answers the state of a setlist nobody voted on as closed, on every route that answers it', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const answerSchema = z.object({ setlist: z.object({ id: z.guid(), status: z.unknown() }) });
    const ask = async (path: string, method: 'GET' | 'POST' | 'PUT', body?: object) =>
      answerSchema.parse(
        await (await jsonRequest(app, path, { method, body, cookieHeader })).json(),
      ).setlist;

    const created = await ask('/api/setlists', 'POST', { name: 'Saturday' });
    const renamed = await ask(`/api/setlists/${created.id}`, 'PUT', { name: 'Sunday' });
    const read = await ask(`/api/setlists/${created.id}`, 'GET');
    const listed = await readJson(
      await jsonRequest(app, '/api/setlists', { cookieHeader }),
      z.object({ setlists: z.array(z.object({ status: z.unknown() })) }),
    );

    expect([created, renamed, read, ...listed.setlists].map(({ status }) => status)).toEqual([
      'locked',
      'locked',
      'locked',
      'locked',
    ]);
  });

  it.each([['locked'], [null]])(
    'opens the vote of a setlist nobody voted on when its author saw its state as %s, and refuses it once another member closed or opened it',
    async (statusSeen) => {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const created = await jsonRequest(app, '/api/setlists', {
        method: 'POST',
        body: { name: 'Saturday' },
        cookieHeader,
      });
      const { setlist } = await readJson(created, setlistSchema);
      const change = async (status: string, seen: unknown): Promise<number> =>
        (
          await jsonRequest(app, `/api/setlists/${setlist.id}/vote-status`, {
            method: 'PUT',
            body: { status, targetSongCount: 12, seen },
            cookieHeader,
          })
        ).status;
      const seen = { status: statusSeen, targetSongCount: null };

      expect(await change('voting', seen)).toBe(200);
      expect(await change('locked', seen)).toBe(409);
    },
  );

  it('drops the breaks of a setlist whose vote closes again', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const first = await createSong(app, cookieHeader, 'Première');
    await score(app, cookieHeader, setlistId, first, 3);
    const close = async (): Promise<void> => {
      await jsonRequest(app, `/api/setlists/${setlistId}/close`, {
        method: 'POST',
        body: { songIds: [first] },
        cookieHeader,
      });
    };
    await close();
    const closedOrder = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/entries`, { cookieHeader }),
      z.object({ entries: z.array(z.object({ id: z.string() })) }),
    );
    const added = await jsonRequest(app, `/api/setlists/${setlistId}/breaks`, {
      method: 'POST',
      body: { afterEntryId: closedOrder.entries[0]?.id, label: 'Intermission' },
      cookieHeader,
    });
    expect(added.status).toBe(201);
    await jsonRequest(app, `/api/setlists/${setlistId}/vote-status`, {
      method: 'PUT',
      body: { status: 'voting' },
      cookieHeader,
    });

    await close();

    const breaks = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/breaks`, { cookieHeader }),
      z.object({ breaks: z.array(z.unknown()) }),
    );
    expect(breaks.breaks).toEqual([]);
  });

  it('reopens a closed vote with every point still posted', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    await score(app, cookieHeader, setlistId, songId, 3);
    await jsonRequest(app, `/api/setlists/${setlistId}/close`, {
      method: 'POST',
      body: { songIds: [songId] },
      cookieHeader,
    });

    await jsonRequest(app, `/api/setlists/${setlistId}/vote-status`, {
      method: 'PUT',
      body: { status: 'voting' },
      cookieHeader,
    });
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.status).toBe('voting');
    expect(board.tallies[0]?.points).toBe(3);
  });

  it('deletes the votes of a member with the member', async () => {
    const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    await score(app, cookieHeader, setlistId, songId, 3);

    const otherId = await createMemberDirectly(app, 'Grace');
    await giveMemberCredentials({ memberId: otherId, username: 'grace' });
    const otherLogin = await loginAsMember(app, 'grace');
    const otherCookie = `${SESSION_COOKIE_NAME}=${extractSessionCookie(otherLogin)}`;
    await jsonRequest(app, `/api/members/${memberId}`, {
      method: 'DELETE',
      cookieHeader: otherCookie,
    });

    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader: otherCookie }),
      boardSchema,
    );
    expect(board.tallies).toEqual([]);
    expect(await testDatabase().select().from(setlistVoteTable)).toEqual([]);
  });

  it('deletes the votes of a song with the song', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    await score(app, cookieHeader, setlistId, songId, 3);

    await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader });
    const board = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(board.tallies).toEqual([]);
    expect(await testDatabase().select().from(setlistVoteTable)).toEqual([]);
  });

  it.each([
    [
      'close',
      'POST' as const,
      (songId: string) => ({ path: 'close', body: { songIds: [songId] } }),
    ],
    [
      'score',
      'PUT' as const,
      (songId: string) => ({ path: `votes/${songId}`, body: { points: 2 } }),
    ],
  ])(
    'refuses a %s naming a song being deleted, and keeps no trace of the song',
    async (_name, method, describeWrite) => {
      const { app, cookieHeader } = await buildAuthenticatedApp();
      const setlistId = await createVotingSetlist(app, cookieHeader, 2);
      const songId = await createSong(app, cookieHeader, 'Première');
      await score(app, cookieHeader, setlistId, songId, 3);
      const { path, body } = describeWrite(songId);

      const [deletion, written] = await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable(getTableName(compositionTable)),
        async () =>
          await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader }),
        async () =>
          await jsonRequest(app, `/api/setlists/${setlistId}/${path}`, {
            method,
            body,
            cookieHeader,
          }),
      );

      expect([deletion.status, written.status]).toEqual([200, 404]);
      expect(await written.json()).toEqual({ error: 'song-not-found' });
      expect(await testDatabase().select().from(setlistEntryTable)).toEqual([]);
      expect(await testDatabase().select().from(setlistVoteTable)).toEqual([]);
      expect(await testDatabase().select().from(setlistTable)).toMatchObject([
        { status: 'voting' },
      ]);
    },
  );

  it('takes the score off a song that is gone without a refusal', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const songId = await createSong(app, cookieHeader, 'Première');
    await jsonRequest(app, `/api/songs/${songId}`, { method: 'DELETE', cookieHeader });
    expect((await score(app, cookieHeader, setlistId, songId, 0)).status).toBe(200);
  });

  it('reports when this member last scored, so the deck can mark what arrived after', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const setlistId = await createVotingSetlist(app, cookieHeader, 2);
    const emptyBoard = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(emptyBoard.lastScoredAt).toBeNull();

    const songId = await createSong(app, cookieHeader, 'Première');
    await score(app, cookieHeader, setlistId, songId, 2);
    const scoredBoard = await readJson(
      await jsonRequest(app, `/api/setlists/${setlistId}/votes`, { cookieHeader }),
      boardSchema,
    );
    expect(scoredBoard.lastScoredAt).not.toBeNull();
  });

  it('answers 404 on a setlist that does not exist', async () => {
    const { app, cookieHeader } = await buildAuthenticatedApp();
    const missing = '11111111-2222-3333-4444-555555555555';
    expect(
      (await jsonRequest(app, `/api/setlists/${missing}/votes`, { cookieHeader })).status,
    ).toBe(404);
    const locked = await jsonRequest(app, `/api/setlists/${missing}/vote-status`, {
      method: 'PUT',
      body: { status: 'locked' },
      cookieHeader,
    });
    expect(locked.status).toBe(404);
  });
});
