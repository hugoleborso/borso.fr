import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { callTool, prepareAssistantBand, useOAuthOrigins } from '../../../test/mcp-utils';
import { deviceEndpoint, readSentNotifications } from '../../../test/push-utils';
import { sessionTable } from './sessions.schema';

const PRACTICE_DATE = '2026-11-03T19:00:00.000Z';
const MOVED_PRACTICE_DATE = '2026-11-04T19:30:00.000Z';

const createdSchema = z.object({ id: z.guid(), kind: z.string(), date: z.string() });
const sessionBodySchema = z.object({
  session: z.object({ id: z.guid(), kind: z.string(), date: z.string() }).loose(),
});

async function readSessionRow(id: string) {
  const rows = await testDatabase().select().from(sessionTable).where(eq(sessionTable.id, id));
  return rows[0];
}

/**
 * @FollowsBlueprint test-back-e2e
 */
describe('sessions tools (back-e2e)', () => {
  useOAuthOrigins();

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates, reads, lists, updates and deletes a session as the routes do', async () => {
    const band = await prepareAssistantBand();

    const created = createdSchema.parse(
      (await callTool(band.assistant, 'save_session', { kind: 'practice', date: PRACTICE_DATE }))
        .body,
    );
    const read = sessionBodySchema.parse(
      (await callTool(band.assistant, 'get_session', { session: created.id })).body,
    );
    const listed = await callTool(band.assistant, 'find_sessions', { when: 'all' });
    const updated = await callTool(band.assistant, 'save_session', {
      session: created.id,
      date: MOVED_PRACTICE_DATE,
    });
    const stored = await readSessionRow(created.id);
    const deleted = await callTool(band.assistant, 'delete', {
      kind: 'session',
      id: created.id,
    });

    expect(created).toEqual({ id: created.id, kind: 'practice', date: PRACTICE_DATE });
    expect(read.session.kind).toBe('practice');
    expect(listed.body).toEqual({
      sessions: [{ id: created.id, kind: 'practice', date: PRACTICE_DATE }],
      total: 1,
    });
    expect(updated).toEqual({ isError: false, body: { id: created.id, updated: ['date'] } });
    expect(stored?.date.toISOString()).toBe(MOVED_PRACTICE_DATE);
    expect(deleted).toEqual({ isError: false, body: { id: created.id, deleted: true } });
    expect(await readSessionRow(created.id)).toBeUndefined();
  });

  it('creates a concert with the fields the route requires', async () => {
    const band = await prepareAssistantBand();

    const created = createdSchema.parse(
      (
        await callTool(band.assistant, 'save_session', {
          kind: 'concert',
          date: PRACTICE_DATE,
          venue: 'La Maroquinerie',
          capacity: 500,
        })
      ).body,
    );
    const stored = await readSessionRow(created.id);
    const missingVenue = await callTool(band.assistant, 'save_session', {
      kind: 'concert',
      date: PRACTICE_DATE,
      capacity: 500,
    });

    expect(stored?.venue).toBe('La Maroquinerie');
    expect(stored?.capacity).toBe(500);
    expect(missingVenue).toEqual({
      isError: true,
      body: {
        error: 'invalid-input',
        fields: { venue: 'Invalid input: expected string, received undefined' },
      },
    });
  });

  it('takes the friends of each member by name, and as the assistant read them', async () => {
    const band = await prepareAssistantBand();
    const { id } = createdSchema.parse(
      (
        await callTool(band.assistant, 'save_session', {
          kind: 'concert',
          date: PRACTICE_DATE,
          venue: 'La Maroquinerie',
          capacity: 500,
          friendsCountPerMember: { Léa: 2 },
        })
      ).body,
    );
    const change = async (friendsCountPerMember: object, seen: object | null) =>
      await callTool(band.assistant, 'save_session', {
        session: id,
        friendsCountPerMember,
        seen: { friendsCountPerMember: seen },
      });
    const read = async () =>
      sessionBodySchema.parse((await callTool(band.assistant, 'get_session', { session: id })).body)
        .session.friendsCountPerMember;

    const accepted = await change({ Léa: 3, Hugo: 1 }, { Léa: 2 });
    const late = await change({ Léa: 5 }, { Léa: 2 });
    const unread = await change({ Léa: 5 }, null);

    expect(accepted.isError).toBe(false);
    expect([late.isError, unread.isError]).toEqual([true, true]);
    expect(await read()).toEqual({ Léa: 3, Hugo: 1 });
  });

  it('refuses to add a session that says what its author saw, and adds none', async () => {
    const band = await prepareAssistantBand();

    const refused = await callTool(band.assistant, 'save_session', {
      kind: 'practice',
      date: PRACTICE_DATE,
      seen: { date: PRACTICE_DATE },
    });

    expect(refused.isError).toBe(true);
    expect(await testDatabase().select().from(sessionTable)).toEqual([]);
  });

  it('answers the refusal codes the routes answer', async () => {
    const band = await prepareAssistantBand();
    const unknownId = randomUUID();
    await callTool(band.assistant, 'save_session', { kind: 'practice', date: PRACTICE_DATE });

    const missing = await callTool(band.assistant, 'get_session', { session: unknownId });
    const missingUpdate = await callTool(band.assistant, 'save_session', {
      session: unknownId,
      date: MOVED_PRACTICE_DATE,
    });
    const emptyUpdate = await callTool(band.assistant, 'save_session', { session: '2026-11-03' });
    const missingDelete = await callTool(band.assistant, 'delete', {
      kind: 'session',
      id: unknownId,
    });
    const missingDay = await callTool(band.assistant, 'delete', {
      kind: 'session',
      id: '2026-11-05',
    });

    expect(missing).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(missingUpdate).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(emptyUpdate).toEqual({ isError: true, body: { error: 'empty-update' } });
    expect(missingDelete).toEqual({ isError: true, body: { error: 'not-found' } });
    expect(missingDay).toEqual({
      isError: true,
      body: { error: 'session-not-found', reference: '2026-11-05' },
    });
  });

  it.each([
    ['adding', {}],
    ['changing', { session: '2026-11-03' }],
  ])(
    'refuses a concert that does not exist when %s a practice, and tells nobody',
    async (_case, target) => {
      const band = await prepareAssistantBand();
      await callTool(band.assistant, 'save_session', { kind: 'practice', date: PRACTICE_DATE });
      const sentBefore = readSentNotifications(band.send).length;

      const refused = await callTool(band.assistant, 'save_session', {
        kind: 'practice',
        date: MOVED_PRACTICE_DATE,
        preparedConcertId: randomUUID(),
        ...target,
      });

      expect(refused).toEqual({ isError: true, body: { error: 'session-not-found' } });
      expect(readSentNotifications(band.send)).toHaveLength(sentBefore);
    },
  );

  it('pushes a created and a changed session to the other members only', async () => {
    const band = await prepareAssistantBand();

    const created = createdSchema.parse(
      (await callTool(band.assistant, 'save_session', { kind: 'practice', date: PRACTICE_DATE }))
        .body,
    );
    await callTool(band.assistant, 'save_session', {
      session: created.id,
      date: MOVED_PRACTICE_DATE,
    });
    const sent = readSentNotifications(band.send);

    expect(sent.map((notification) => notification.endpoint)).toEqual([
      deviceEndpoint('lea-phone'),
      deviceEndpoint('lea-phone'),
    ]);
    expect(sent.map((notification) => notification.tag)).toEqual([
      `session:${created.id}`,
      `session:${created.id}`,
    ]);
  });
});
