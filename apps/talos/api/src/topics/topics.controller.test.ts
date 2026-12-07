import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { writeMemory } from '../../../test/memory-fixture';

const TITLE_FIELD = 'titre';

const TOPICS_STATE = {
  genere: '2026-12-07T03:00:00+01:00',
  sujets: [
    {
      page: 'second-brain/projets/revue-atlas',
      [TITLE_FIELD]: 'Revue Atlas',
      meteo: 'orange',
      raison: 'Revue jeudi 14:00, chiffres à consolider',
      engagements: ['engagements/2026-12-09-budget-acme.md'],
    },
    { page: 'second-brain/projets/serre', [TITLE_FIELD]: 'Serre', meteo: 'vert' },
  ],
};

async function writeTopicsState(value: unknown): Promise<void> {
  await writeMemory([{ op: 'state.set', key: 'sujets', value }], 'sujets');
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('GET /api/topics', () => {
  it('reads the topics the agent sorted, in their order', async () => {
    await writeTopicsState(TOPICS_STATE);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/topics', { cookie: await signIn() });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      generatedAt: '2026-12-07T03:00:00+01:00',
      topics: [
        {
          page: 'second-brain/projets/revue-atlas',
          title: 'Revue Atlas',
          weather: 'orange',
          reason: 'Revue jeudi 14:00, chiffres à consolider',
          commitmentPaths: ['engagements/2026-12-09-budget-acme'],
        },
        {
          page: 'second-brain/projets/serre',
          title: 'Serre',
          weather: 'green',
          reason: null,
          commitmentPaths: [],
        },
      ],
    });
  });

  it('answers no topic when the state is missing', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/topics', { cookie: await signIn() });
    expect(await response.json()).toEqual({ generatedAt: null, topics: [] });
  });

  it('answers no topic when the state is unreadable', async () => {
    await writeTopicsState(['Revue Atlas']);
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/topics', { cookie: await signIn() });
    expect(await response.json()).toEqual({ generatedAt: null, topics: [] });
  });

  it('answers 404 to a POST, a PUT and a DELETE and leaves the state as written', async () => {
    await writeTopicsState(TOPICS_STATE);
    const { app } = buildTestContext();
    const cookie = await signIn();
    const before = await (await requestJson(app, '/api/topics', { cookie })).text();
    for (const method of ['POST', 'PUT', 'DELETE'] as const) {
      const response = await requestJson(app, '/api/topics', {
        method,
        cookie,
        body: { generatedAt: null, topics: [] },
      });
      expect(response.status).toBe(404);
    }
    const after = await (await requestJson(app, '/api/topics', { cookie })).text();
    expect(after).toBe(before);
    expect(after).toContain('second-brain/projets/serre');
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/topics')).status).toBe(401);
  });
});
