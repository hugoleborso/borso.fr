import type { Hono } from 'hono';
import { and, eq, isNotNull } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest, readJson } from '../../../test/auth-utils';
import {
  abortCommitsWritingTable,
  holdWritesToTable,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { concertRegistrationTable } from './concert-registrations.schema';
import { drawWinners } from './concert-registration-draw.service';

const UNKNOWN_ID = '00000000-0000-0000-0000-000000000000';
const FIRST_DRAW_AT = new Date('2026-12-17T21:00:00.000Z');
const SECOND_DRAW_AT = new Date('2026-12-17T21:05:00.000Z');
const ENTRANTS = ['Ana', 'Bea', 'Cleo', 'Dan', 'Eve', 'Fay'];

const errorEnvelope = z.object({ error: z.string() });
const registeredEnvelope = z.object({ registrationId: z.guid(), editToken: z.string() });
const registrationsEnvelope = z.object({
  registrations: z.array(
    z.object({
      id: z.guid(),
      firstName: z.string(),
      email: z.string(),
      drawnAt: z.string().nullable(),
    }),
  ),
});
type ListedRegistration = z.infer<typeof registrationsEnvelope>['registrations'][number];

interface MemberApp {
  readonly app: Hono;
  readonly cookieHeader: string;
}

async function createSession(
  { app, cookieHeader }: MemberApp,
  details: Readonly<Record<string, unknown>>,
): Promise<string> {
  const created = await jsonRequest(app, '/api/sessions', {
    method: 'POST',
    cookieHeader,
    body: { ...details, date: new Date().toISOString() },
  });
  const { session } = await readJson(created, z.object({ session: z.object({ id: z.guid() }) }));
  return session.id;
}

async function signUp(app: Hono, sessionId: string, firstName: string) {
  return await jsonRequest(app, `/api/concert-registrations/concerts/${sessionId}/registrations`, {
    method: 'POST',
    body: { firstName, email: `${firstName.toLowerCase()}@example.com` },
  });
}

async function createConcertWith(member: MemberApp, firstNames: readonly string[]) {
  const sessionId = await createSession(member, {
    kind: 'concert',
    venue: 'La Cave',
    capacity: 120,
  });
  for (const firstName of firstNames) await signUp(member.app, sessionId, firstName);
  return sessionId;
}

async function draw({ app, cookieHeader }: MemberApp, sessionId: string, isRedraw = false) {
  return await jsonRequest(
    app,
    `/api/concert-registrations/concerts/${sessionId}/registrations/draw`,
    { method: 'POST', cookieHeader, body: { replacesWinners: isRedraw } },
  );
}

async function listRegistrations({ app, cookieHeader }: MemberApp, sessionId: string) {
  const listed = await jsonRequest(
    app,
    `/api/concert-registrations/concerts/${sessionId}/registrations`,
    { cookieHeader },
  );
  return (await readJson(listed, registrationsEnvelope)).registrations;
}

async function removeRegistration(
  { app, cookieHeader }: MemberApp,
  sessionId: string,
  registrationId: string,
) {
  return await jsonRequest(
    app,
    `/api/concert-registrations/concerts/${sessionId}/registrations/${registrationId}`,
    { method: 'DELETE', cookieHeader },
  );
}

function selectWinners(registrations: readonly ListedRegistration[]) {
  return registrations.filter(({ drawnAt }) => drawnAt !== null);
}

async function listWinnersDrawnAt(sessionId: string, drawnAt: Date): Promise<string[]> {
  const rows = await testDatabase()
    .select({ firstName: concertRegistrationTable.firstName })
    .from(concertRegistrationTable)
    .where(
      and(
        eq(concertRegistrationTable.sessionId, sessionId),
        eq(concertRegistrationTable.drawnAt, drawnAt),
      ),
    );
  return rows.map(({ firstName }) => firstName).toSorted();
}

async function countStoredWinners(): Promise<number> {
  const winners = await testDatabase()
    .select({ id: concertRegistrationTable.id })
    .from(concertRegistrationTable)
    .where(isNotNull(concertRegistrationTable.drawnAt));
  return winners.length;
}

function statusesInOrder(responses: readonly Response[]): number[] {
  return responses.map(({ status }) => status).toSorted((first, second) => first - second);
}

const pickNewestSignUps = (): number => 0;
const pickOldestSignUps = (): number => 0.99;

// @FollowsBlueprint test-back-e2e
describe('the draw of the winners of a concert (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('saves three winners with their emails, and answers the list a later read gives', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);

    const drawn = await draw(member, sessionId);

    expect(drawn.status).toBe(200);
    const { registrations } = await readJson(drawn, registrationsEnvelope);
    expect(registrations).toHaveLength(ENTRANTS.length);
    const winners = selectWinners(registrations);
    expect(winners).toHaveLength(3);
    for (const winner of winners) {
      expect(winner.email).toBe(`${winner.firstName.toLowerCase()}@example.com`);
    }
    expect(await listRegistrations(member, sessionId)).toStrictEqual(registrations);
  });

  it('draws the sign-ups the random numbers name, at the time it is given, on its concert only', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    const otherConcertId = await createConcertWith(member, ENTRANTS);

    await drawWinners({
      sessionId,
      replacesWinners: false,
      random: pickOldestSignUps,
      now: FIRST_DRAW_AT,
    });

    expect(await listWinnersDrawnAt(sessionId, FIRST_DRAW_AT)).toStrictEqual([
      'Ana',
      'Bea',
      'Cleo',
    ]);
    expect(selectWinners(await listRegistrations(member, otherConcertId))).toStrictEqual([]);
  });

  it('draws everyone when fewer than three signed up, and nobody on an empty concert', async () => {
    const member = await buildAuthenticatedApp();
    const smallConcertId = await createConcertWith(member, ['Ana', 'Bea']);
    const emptyConcertId = await createConcertWith(member, []);

    await draw(member, smallConcertId);
    const emptyDraw = await draw(member, emptyConcertId);

    expect(selectWinners(await listRegistrations(member, smallConcertId))).toHaveLength(2);
    expect(emptyDraw.status).toBe(200);
    expect(await emptyDraw.json()).toStrictEqual({ registrations: [] });
  });

  it('answers 409 to a draw over the winners that did not ask to replace them, and changes nothing', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    await draw(member, sessionId);
    const before = await listRegistrations(member, sessionId);

    const again = await draw(member, sessionId);

    expect(again.status).toBe(409);
    expect((await readJson(again, errorEnvelope)).error).toBe('already-drawn');
    expect(await listRegistrations(member, sessionId)).toStrictEqual(before);
  });

  it('replaces the three winners when asked to, so the former ones lose their place', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    const base = { sessionId, replacesWinners: true };

    await drawWinners({ ...base, random: pickOldestSignUps, now: FIRST_DRAW_AT });
    await drawWinners({ ...base, random: pickNewestSignUps, now: SECOND_DRAW_AT });

    expect(await listWinnersDrawnAt(sessionId, FIRST_DRAW_AT)).toStrictEqual([]);
    expect(await listWinnersDrawnAt(sessionId, SECOND_DRAW_AT)).toStrictEqual([
      'Dan',
      'Eve',
      'Fay',
    ]);
    expect(await countStoredWinners()).toBe(3);
  });

  it('keeps the draw of one member when two draw at the same moment', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);

    const answers = await runWithWritesToTableHeld(
      'concert_registration',
      2,
      async () => await Promise.all([draw(member, sessionId), draw(member, sessionId)]),
    );

    expect(statusesInOrder(answers)).toEqual([200, 409]);
    const kept = answers.find(({ status }) => status === 200) ?? new Response();
    const { registrations } = await readJson(kept, registrationsEnvelope);
    expect(await listRegistrations(member, sessionId)).toStrictEqual(registrations);
    expect(await countStoredWinners()).toBe(3);
  });

  it('keeps three winners when two members replace them at the same moment', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    await draw(member, sessionId);

    const answers = await runWithWritesToTableHeld(
      'concert_registration',
      2,
      async () => await Promise.all([draw(member, sessionId, true), draw(member, sessionId, true)]),
    );

    expect(statusesInOrder(answers)).toEqual([200, 200]);
    expect(await countStoredWinners()).toBe(3);
  });

  it('draws once when the commit conflicts and the transaction runs again', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);

    const removeSimulatedConflict = await abortCommitsWritingTable('concert_registration', 1);
    try {
      expect((await draw(member, sessionId)).status).toBe(200);
    } finally {
      await removeSimulatedConflict();
    }
    expect(await countStoredWinners()).toBe(3);
  });

  it('keeps every other winner when a sign-up is removed while the draw is being written, and draws nobody in its place', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ['Ana', 'Bea', 'Cleo']);
    const [removedEntry] = await listRegistrations(member, sessionId);
    const removedId = removedEntry?.id ?? '';

    const [drawn, removed] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('concert_registration'),
      async () => await draw(member, sessionId),
      async () => await removeRegistration(member, sessionId, removedId),
    );

    expect([drawn.status, removed.status]).toEqual([200, 204]);
    const remaining = await listRegistrations(member, sessionId);
    expect(remaining.map(({ id }) => id)).not.toContain(removedId);
    expect(remaining).toHaveLength(2);
    expect(selectWinners(remaining)).toHaveLength(2);
  });

  it('takes the win away with the sign-up, and a new sign-up of the same mailbox is no winner', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    await draw(member, sessionId);
    const [removedWinner, ...otherWinners] = selectWinners(
      await listRegistrations(member, sessionId),
    );

    await removeRegistration(member, sessionId, removedWinner?.id ?? '');
    await signUp(member.app, sessionId, removedWinner?.firstName ?? '');

    expect(selectWinners(await listRegistrations(member, sessionId))).toStrictEqual(otherWinners);
  });

  it('refuses the draw of a concert deleted while the draw was starting, and keeps no sign-up', async () => {
    const member = await buildAuthenticatedApp();
    const { app, cookieHeader } = member;
    const sessionId = await createConcertWith(member, ENTRANTS);

    const [deletion, drawn] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('concert_registration'),
      async () =>
        await jsonRequest(app, `/api/sessions/${sessionId}`, { method: 'DELETE', cookieHeader }),
      async () => await draw(member, sessionId),
    );

    expect(deletion.status).toBe(200);
    expect(drawn.status).toBe(422);
    expect((await readJson(drawn, errorEnvelope)).error).toBe('not-a-concert');
    expect(await listRegistrations(member, sessionId)).toStrictEqual([]);
  });

  it('refuses a draw on a practice and on a session that does not exist', async () => {
    const member = await buildAuthenticatedApp();
    const practiceId = await createSession(member, { kind: 'practice' });
    for (const sessionId of [practiceId, UNKNOWN_ID]) {
      const drawn = await draw(member, sessionId);
      expect(drawn.status).toBe(422);
      expect((await readJson(drawn, errorEnvelope)).error).toBe('not-a-concert');
    }
  });

  it('tells no fan and no visitor that a draw was made', async () => {
    const member = await buildAuthenticatedApp();
    const { app } = member;
    const sessionId = await createConcertWith(member, []);
    const { registrationId, editToken } = await readJson(
      await signUp(app, sessionId, 'Ana'),
      registeredEnvelope,
    );
    await draw(member, sessionId);
    expect(await countStoredWinners()).toBe(1);

    const root = '/api/concert-registrations';
    const extraHeaders = { 'x-registration-token': editToken };
    const publicAnswers = [
      await jsonRequest(app, `${root}/upcoming`),
      await jsonRequest(app, `${root}/members`),
      await jsonRequest(app, `${root}/concerts/${sessionId}/calendar`),
      await signUp(app, sessionId, 'Bea'),
      await signUp(app, sessionId, 'Ana'),
      await jsonRequest(app, `${root}/registrations/${registrationId}`, { extraHeaders }),
      await jsonRequest(app, `${root}/registrations/${registrationId}`, {
        method: 'PATCH',
        extraHeaders,
        body: { comingForMemberId: null },
      }),
    ];

    expect(publicAnswers.map(({ status }) => status)).toEqual([200, 200, 200, 201, 409, 200, 200]);
    for (const answer of publicAnswers) expect(await answer.text()).not.toMatch(/drawn|winner/i);
  });

  it('writes the ids and the counts of a draw in its wide event, never a name or an email', async () => {
    const member = await buildAuthenticatedApp();
    const sessionId = await createConcertWith(member, ENTRANTS);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const drawn = await draw(member, sessionId);
    const writtenLines = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();

    const { registrations } = await readJson(drawn, registrationsEnvelope);
    const winnerIds = selectWinners(registrations).map(({ id }) => id);
    expect(writtenLines).toHaveLength(1);
    expect(JSON.parse(writtenLines[0] ?? '')).toMatchObject({
      'concert.id': sessionId,
      'draw.replaces_winners': false,
      'draw.entrant_count': ENTRANTS.length,
      'draw.replaced_winner_ids': [],
      'draw.winner_ids': expect.toSatisfy(
        (ids: readonly string[]) => ids.toSorted().join() === winnerIds.toSorted().join(),
      ),
    });
    for (const { firstName, email } of registrations) {
      expect(writtenLines[0]).not.toContain(email);
      expect(writtenLines[0]).not.toContain(`"${firstName}"`);
    }
  });
});
