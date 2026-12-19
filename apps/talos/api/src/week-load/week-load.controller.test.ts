import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { writeMemory } from '../../../test/memory-fixture';

const WEEK_STATE = {
  genere: '2026-12-07T03:00:00+01:00',
  du: '2026-12-07',
  au: '2026-12-13',
  note: 4,
  verdict: 'chargee',
  conseil: 'Semaine chargée, garde tes soirées pour te reposer.',
  jours: [
    {
      date: '2026-12-08',
      heures_reunion: 2,
      soiree: null,
      charge: 'vert',
      sport: 'Course 18:00',
    },
    {
      date: '2026-12-07',
      heures_reunion: 5.5,
      heures_a_confirmer: 1,
      soiree: 'Dîner chez des amis',
      soiree_type: 'bloc',
      charge: 'orange',
      sport: null,
    },
  ],
  echeances: 3,
  sources_ko: [],
};

async function writeWeekState(value: unknown): Promise<void> {
  await writeMemory([{ op: 'state.set', key: 'semaine', value }], 'semaine');
}

beforeEach(async () => {
  await truncateAllTables();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T08:00:00Z'));
  return () => {
    vi.useRealTimers();
  };
});

// @FollowsBlueprint test-back-e2e
describe('GET /api/week-load', () => {
  it('reads the week the agent computed, days by date', async () => {
    await writeWeekState(WEEK_STATE);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/week-load', { cookie: await signIn() });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      week: {
        generatedAt: '2026-12-07T03:00:00+01:00',
        from: '2026-12-07',
        to: '2026-12-13',
        score: 4,
        verdict: 'busy',
        advice: 'Semaine chargée, garde tes soirées pour te reposer.',
        deadlineCount: 3,
        days: [
          {
            date: '2026-12-07',
            meetingHours: 5.5,
            hoursToConfirm: 1,
            evening: 'Dîner chez des amis',
            eveningKind: 'block',
            load: 'orange',
            sport: null,
          },
          {
            date: '2026-12-08',
            meetingHours: 2,
            hoursToConfirm: 0,
            evening: null,
            eveningKind: null,
            load: 'green',
            sport: 'Course 18:00',
          },
        ],
      },
    });
  });

  it('answers no week when the state is missing', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/week-load', { cookie: await signIn() });
    expect(await response.json()).toEqual({ week: null });
  });

  it('answers no week when the state is unreadable', async () => {
    await writeWeekState({ markdown: '- **Lun 7** · revue' });
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/week-load', { cookie: await signIn() });
    expect(await response.json()).toEqual({ week: null });
  });

  it('answers no week when today is past its last day', async () => {
    await writeWeekState({ ...WEEK_STATE, du: '2026-11-30', au: '2026-12-06' });
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/week-load', { cookie: await signIn() });
    expect(await response.json()).toEqual({ week: null });
  });

  it('reads today as the day in Paris, so a week shows from midnight there', async () => {
    vi.setSystemTime(new Date('2026-12-06T23:30:00Z'));
    await writeWeekState(WEEK_STATE);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/week-load', { cookie: await signIn() });
    expect(await response.json()).toMatchObject({ week: { from: '2026-12-07' } });
  });

  it('answers 404 to a POST, a PUT and a DELETE and leaves the state as written', async () => {
    await writeWeekState(WEEK_STATE);
    const { app } = buildTestContext();
    const cookie = await signIn();
    const before = await (await requestJson(app, '/api/week-load', { cookie })).text();
    for (const method of ['POST', 'PUT', 'DELETE'] as const) {
      const response = await requestJson(app, '/api/week-load', {
        method,
        cookie,
        body: { week: null },
      });
      expect(response.status).toBe(404);
    }
    const after = await (await requestJson(app, '/api/week-load', { cookie })).text();
    expect(after).toBe(before);
    expect(after).toContain('Dîner chez des amis');
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/week-load')).status).toBe(401);
  });
});
