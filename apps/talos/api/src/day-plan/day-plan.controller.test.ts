import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { writeMemory } from '../../../test/memory-fixture';

const TITLE_FIELD = 'titre';
const PLACE_FIELD = 'lieu';

const DAY_PLAN_STATE = {
  genere: '2026-12-07T07:17:00+01:00',
  date: '2026-12-07',
  [PLACE_FIELD]: 'Lyon',
  une_ligne: 'Revue Atlas à 14:00',
  reunions: [
    {
      debut: '2026-12-07T14:00:00+01:00',
      [TITLE_FIELD]: 'Revue trimestrielle Atlas',
      prepa: 'second-brain/reunions/2026-12-07-revue-atlas',
      compte: true,
    },
    { debut: '2026-12-07T09:30:00+01:00', [TITLE_FIELD]: 'Point équipe', compte: false },
  ],
  taches: ['a1b2c3d4e5', 'f6a7b8c9d0'],
};

async function writeDayPlanState(value: unknown): Promise<void> {
  await writeMemory([{ op: 'state.set', key: 'aujourdhui', value }], 'aujourdhui');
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
describe('GET /api/day-plan', () => {
  it('reads the plan the morning brief wrote for today', async () => {
    await writeDayPlanState(DAY_PLAN_STATE);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/day-plan', { cookie: await signIn() });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      plan: {
        generatedAt: '2026-12-07T07:17:00+01:00',
        date: '2026-12-07',
        place: 'Lyon',
        meetings: [
          {
            startsAt: '2026-12-07T14:00:00+01:00',
            title: 'Revue trimestrielle Atlas',
            prepPage: 'second-brain/reunions/2026-12-07-revue-atlas',
            matters: true,
          },
          {
            startsAt: '2026-12-07T09:30:00+01:00',
            title: 'Point équipe',
            prepPage: null,
            matters: false,
          },
        ],
        todoIds: ['a1b2c3d4e5', 'f6a7b8c9d0'],
      },
    });
  });

  it('answers no plan when the state is missing', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/day-plan', { cookie: await signIn() });
    expect(await response.json()).toEqual({ plan: null });
  });

  it('answers no plan when the state is unreadable', async () => {
    await writeDayPlanState('pas un plan');
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/day-plan', { cookie: await signIn() });
    expect(await response.json()).toEqual({ plan: null });
  });

  it('answers no plan when the state was written for yesterday', async () => {
    await writeDayPlanState({ ...DAY_PLAN_STATE, date: '2026-12-06' });
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/day-plan', { cookie: await signIn() });
    expect(await response.json()).toEqual({ plan: null });
  });

  it('reads today as the day in Paris, so a plan shows from midnight there', async () => {
    vi.setSystemTime(new Date('2026-12-06T23:30:00Z'));
    await writeDayPlanState(DAY_PLAN_STATE);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/day-plan', { cookie: await signIn() });
    expect(await response.json()).toMatchObject({ plan: { date: '2026-12-07' } });
  });

  it('answers 404 to a POST, a PUT and a DELETE and leaves the state as written', async () => {
    await writeDayPlanState(DAY_PLAN_STATE);
    const { app } = buildTestContext();
    const cookie = await signIn();
    const before = await (await requestJson(app, '/api/day-plan', { cookie })).text();
    for (const method of ['POST', 'PUT', 'DELETE'] as const) {
      const response = await requestJson(app, '/api/day-plan', {
        method,
        cookie,
        body: { plan: null },
      });
      expect(response.status).toBe(404);
    }
    const after = await (await requestJson(app, '/api/day-plan', { cookie })).text();
    expect(after).toBe(before);
    expect(after).toContain('Revue trimestrielle Atlas');
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/day-plan')).status).toBe(401);
  });
});
