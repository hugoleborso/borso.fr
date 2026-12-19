import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { lambdaEnvironmentFrom } from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { improvementTable } from '../improvements/improvements.schema';
import { listInspirationViewsNewestFirst } from '../inspirations/inspirations.service';
import { listUpcomingConcerts } from '../concert-registrations/concert-registrations.service';
import { listInstruments } from '../instruments/instruments.repository';
import { listMembers } from '../members/members.repository';
import { listGrantsOfMember } from '../oauth/oauth.repository';
import { listSessions } from '../sessions/sessions.repository';
import { listEntries } from '../setlists/setlist-entry.repository';
import { listSetlistsOfSession } from '../setlists/setlists.repository';
import { listSongsNewestFirst } from '../songs/songs.repository';
import { readPersonalFlame } from '../streaks/streaks.service';
import { listTasks } from '../tasks/tasks.repository';
import { seedPreviewFixture } from './test-seed.service';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const SEED_ADMIN_PASSWORD = 'pragma-preview';

const summarySchema = z.object({
  instruments: z.number(),
  members: z.number(),
  songs: z.number(),
  tasks: z.number(),
  setlistEntries: z.number(),
  adminPassword: z.string(),
  adminCredentials: z.enum(['created', 'already-set']),
});

async function postSeed(): Promise<Response> {
  return createApp().request('/api/__test/seed', { method: 'POST' });
}

const VALIDATOR_ADDRESS = '198.51.100.90';
const LATE_EVENING_AFTER_CLOCK_CHANGE = new Date('2026-10-29T22:30:00Z');
const SEEDED_HUGO_FLAME_DAYS = 4;
const LOGIN_BUDGET = 5;

async function postLogin(password: string, username = 'hugo'): Promise<Response> {
  return createApp().request(
    '/api/auth/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }),
    },
    lambdaEnvironmentFrom(VALIDATOR_ADDRESS),
  );
}

// @FollowsBlueprint test-back-e2e
describe('__test/test-seed.controller (back-e2e)', () => {
  const originalFlag = process.env[TEST_SEED_FLAG];

  beforeAll(() => {
    process.env[TEST_SEED_FLAG] = '1';
  });

  afterAll(() => {
    if (originalFlag === undefined) delete process.env[TEST_SEED_FLAG];
    else process.env[TEST_SEED_FLAG] = originalFlag;
  });

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('seeds a coherent fixture (instruments, members, songs, setlist)', async () => {
    const response = await postSeed();
    expect(response.status).toBe(200);
    const summary = summarySchema.parse(await response.json());
    expect(summary).toEqual({
      instruments: 6,
      members: 4,
      songs: 6,
      tasks: 6,
      setlistEntries: 6,
      adminPassword: SEED_ADMIN_PASSWORD,
      adminCredentials: 'created',
    });

    expect((await listInstruments()).length).toBe(6);
    expect((await listMembers()).length).toBe(4);

    const tasks = await listTasks();
    expect(tasks.length).toBe(6);
    const members = await listMembers();
    const memberIdByName = new Map(members.map((member) => [member.firstName, member.id]));
    const songIdByTitle = new Map(
      (await listSongsNewestFirst()).map((song) => [song.title, song.id]),
    );
    const bridge = tasks.find((task) => task.title === 'Réécrire le pont');
    expect(bridge?.assigneeId).toBe(memberIdByName.get('Hugo'));
    expect(bridge?.songId).toBe(songIdByTitle.get('Runaway Sun'));
    expect(tasks.filter((task) => task.assigneeId === null).length).toBe(1);

    const songs = await listSongsNewestFirst();
    expect(songs.length).toBe(6);
    expect(songs.every((song) => song.baseEnergy !== null)).toBe(true);

    const sessions = await listSessions();
    expect(sessions.length).toBe(1);
    const sessionId = sessions[0]?.id;
    expect(sessionId).toBeDefined();
    if (sessionId === undefined) return;
    const setlists = await listSetlistsOfSession(sessionId);
    expect(setlists.length).toBe(1);
    const setlist = setlists[0];
    if (setlist === undefined) return;
    const setlistEntries = await listEntries(setlist.id);
    expect(setlistEntries.length).toBe(6);
    expect(setlistEntries.every((entry) => entry.energy === null)).toBe(true);
  });

  it('adds on request a practice of today with three songs, so its action row is crowded', async () => {
    const before = Date.now();
    const response = await createApp().request('/api/__test/seed?practice=today', {
      method: 'POST',
    });
    expect(response.status).toBe(200);
    const practice = (await listSessions()).find((session) => session.kind === 'practice');
    if (practice === undefined) throw new Error('the seed wrote no practice');
    expect(practice.date.getTime()).toBeGreaterThanOrEqual(before);
    expect(practice.date.getTime()).toBeLessThanOrEqual(Date.now());
    const [setlist] = await listSetlistsOfSession(practice.id);
    if (setlist === undefined) throw new Error('the seeded practice has no setlist');
    const songTitleById = new Map(
      (await listSongsNewestFirst()).map((song) => [song.id, song.title]),
    );
    const practiceEntriesInOrder = (await listEntries(setlist.id)).toSorted(
      (left, right) => left.position - right.position,
    );
    expect(practiceEntriesInOrder.map((entry) => songTitleById.get(entry.songId))).toEqual([
      'Runaway Sun',
      'Last Call',
      'Lightning',
    ]);
  });

  it('seeds no practice by default, so a session today does not light every flame', async () => {
    await postSeed();
    expect((await listSessions()).map((session) => session.kind)).toEqual(['concert']);
  });

  it('gives the concert a public message, so the ticket and its calendar file carry a note', async () => {
    await postSeed();
    const [concert] = await listUpcomingConcerts(new Date());
    expect(concert?.message).toBe('Portes à 20 h, premier morceau à 20 h 30.');
  });

  it('keeps an inspiration whose author was deleted, so its card reads former member', async () => {
    await postSeed();
    const inspirations = await listInspirationViewsNewestFirst();
    expect(
      inspirations.map((inspiration) => [inspiration.title, inspiration.authorMemberId]),
    ).toEqual([['Call Me Maybe', null]]);
    expect(inspirations[0]?.authorName).toBeNull();
    expect((await listMembers()).map((member) => member.firstName)).not.toContain('Théo');
  });

  it('seeds Hugo his planned flame on a late evening after the 25 October clock change', async () => {
    await seedPreviewFixture(LATE_EVENING_AFTER_CLOCK_CHANGE, 'http://localhost');
    const hugo = (await listMembers()).find((member) => member.firstName === 'Hugo');
    if (hugo === undefined) throw new Error('the seed has no Hugo');
    const flame = await readPersonalFlame(hugo.id, LATE_EVENING_AFTER_CLOCK_CHANGE);
    expect(flame.days).toBe(SEEDED_HUGO_FLAME_DAYS);
    expect(flame.isTodayCounted).toBe(false);
  });

  it('bootstraps the admin password so the seeded preview is loginable', async () => {
    await postSeed();
    const loginResponse = await postLogin(SEED_ADMIN_PASSWORD);
    expect(loginResponse.status).toBe(200);
  });

  it('lets a validator reopen sign-in after exhausting its budget', async () => {
    await postSeed();
    for (let attempt = 0; attempt < LOGIN_BUDGET; attempt += 1) {
      await postLogin('not-the-password');
    }
    expect((await postLogin(SEED_ADMIN_PASSWORD)).status).toBe(429);
    const reset = await createApp().request('/api/__test/rate-limits/reset', { method: 'POST' });
    expect(reset.status).toBe(200);
    expect((await postLogin(SEED_ADMIN_PASSWORD)).status).toBe(200);
  });

  it('is idempotent — re-seeding replaces rather than appends', async () => {
    await postSeed();
    await postSeed();
    expect((await listSongsNewestFirst()).length).toBe(6);
  });

  it('clears on a re-seed a table it never seeds, so no row outlives the member it names', async () => {
    await postSeed();
    await testDatabase().insert(improvementTable).values({
      title: 'Left by an earlier preview',
      status: 'idea',
      authorMemberId: randomUUID(),
      createdAt: new Date(),
    });
    await postSeed();
    expect(await testDatabase().select().from(improvementTable)).toEqual([]);
  });

  it('connects one assistant to Hugo, used a moment ago, and names its client', async () => {
    await postSeed();
    const response = await postSeed();
    const summary = z.object({ assistantClientId: z.string() }).parse(await response.json());
    const hugo = (await listMembers()).find((member) => member.firstName === 'Hugo');
    if (hugo === undefined) throw new Error('the seed wrote no Hugo');
    const grants = await listGrantsOfMember(hugo.id, new Date());
    expect(grants.map((grant) => grant.clientName)).toEqual(['Claude Code']);
    expect(grants[0]?.lastUsedAt?.getTime()).toBeLessThan(grants[0]?.createdAt.getTime() ?? 0);
    expect(summary.assistantClientId.length).toBeGreaterThan(0);
  });

  it('serves the fixture calendars the seed attaches, and a reset address as 410', async () => {
    const feed = await createApp().request('/api/__test/calendar-feeds/hugo.ics');
    expect(feed.status).toBe(200);
    expect(feed.headers.get('content-type')).toContain('text/plain');
    expect(await feed.text()).toContain('BEGIN:VCALENDAR');
    const gone = await createApp().request('/api/__test/calendar-feeds/gone.ics');
    expect(gone.status).toBe(410);
  });

  it('attaches no fixture calendar to a seed served over plain http', async () => {
    const response = await postSeed();
    const summary = z.object({ calendarFeeds: z.number() }).parse(await response.json());
    expect(summary.calendarFeeds).toBe(0);
  });

  it('reports whether this stage can read the production schema', async () => {
    const response = await createApp().request('/api/__test/production-boundary');
    const body = z
      .object({
        productionBoundary: z.enum(['enforced', 'open', 'nothing-to-read', 'inconclusive']),
      })
      .parse(await response.json());
    expect(body.productionBoundary).toBe('nothing-to-read');
  });

  it('is not mounted when ALLOW_TEST_SEED is unset', async () => {
    const saved = process.env[TEST_SEED_FLAG];
    delete process.env[TEST_SEED_FLAG];
    try {
      const response = await postSeed();
      expect(response.status).toBe(404);
    } finally {
      if (saved !== undefined) process.env[TEST_SEED_FLAG] = saved;
    }
  });
});
