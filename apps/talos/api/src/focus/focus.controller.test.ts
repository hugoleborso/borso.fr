import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { readMemoryEvents, seedMemoryInDatabase, writeMemory } from '../../../test/memory-fixture';

const WRITE_METHODS = ['POST', 'PUT', 'DELETE'] as const;

beforeEach(async () => {
  await truncateAllTables();
  await seedMemoryInDatabase();
});

// @FollowsBlueprint test-back-e2e
describe('the focus routes', () => {
  it('reads and replaces the stored focus', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    expect(await (await requestJson(app, '/api/focus', { cookie })).json()).toEqual({
      updatedOn: '2026-10-04',
      items: [{ title: 'Atelier Acme', why: 'la date approche', horizon: '2026-10-09' }],
    });
    const replaced = await requestJson(app, '/api/focus', {
      method: 'PUT',
      body: { items: [{ title: 'Rappeler Alice Martin' }, { title: 'Devis Acme' }] },
      cookie,
    });
    const focus: { items: { title: string }[] } = await replaced.json();
    expect(focus.items).toEqual([{ title: 'Rappeler Alice Martin' }, { title: 'Devis Acme' }]);
    const events = await readMemoryEvents();
    expect(events.filter((event) => event.actor === 'pwa').map((event) => event.operation)).toEqual(
      ['focus.replace'],
    );
  });

  it('refuses a ninth item with a French message, and keeps the stored focus', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const acme = { title: 'Acme' };
    const response = await requestJson(app, '/api/focus', {
      method: 'PUT',
      body: { items: Array.from({ length: 9 }, () => acme) },
      cookie,
    });
    expect(await (await requestJson(app, '/api/focus', { cookie })).json()).toMatchObject({
      items: [{ title: 'Atelier Acme' }],
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Requête invalide.' });
  });

  it('stores the topic page of an item and answers it back, and none for an item without', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    await requestJson(app, '/api/focus', {
      method: 'PUT',
      body: {
        items: [
          { title: 'Livrer la revue Atlas', topic: 'second-brain/projets/revue-atlas' },
          { title: 'Devis Acme' },
        ],
      },
      cookie,
    });
    expect(await (await requestJson(app, '/api/focus', { cookie })).json()).toMatchObject({
      items: [
        { title: 'Livrer la revue Atlas', topic: 'second-brain/projets/revue-atlas' },
        { title: 'Devis Acme' },
      ],
    });
    const focus: { items: object[] } = await (
      await requestJson(app, '/api/focus', { cookie })
    ).json();
    expect(focus.items[1]).not.toHaveProperty('topic');
  });
});

describe('GET /api/focus/candidates', () => {
  const CANDIDATES = {
    genere: '2026-12-06T18:00:00+01:00',
    candidats: [
      {
        title: 'Livrer la revue Atlas',
        why: 'La revue de jeudi décide du budget 2027.',
        horizon: '2026-12-10',
        sujet: 'second-brain/projets/revue-atlas',
      },
      { title: 'Rappeler | Alice' },
      { title: 'Reprendre le sport trois fois', horizon: 'dimanche' },
    ],
  };

  it('reads the candidates the Sunday review stored, dropping an unusable one', async () => {
    await writeMemory(
      [{ op: 'state.set', key: 'focus_candidats', value: CANDIDATES }],
      'focus-candidats',
    );
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/focus/candidates', { cookie: await signIn() });
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      generatedAt: '2026-12-06T18:00:00+01:00',
      candidates: [
        {
          title: 'Livrer la revue Atlas',
          why: 'La revue de jeudi décide du budget 2027.',
          horizon: '2026-12-10',
          topic: 'second-brain/projets/revue-atlas',
        },
        { title: 'Reprendre le sport trois fois', why: null, horizon: null, topic: null },
      ],
    });
  });

  it.each([
    ['missing', []],
    ['holding no list', [{ op: 'state.set', key: 'focus_candidats', value: { candidats: 6 } }]],
  ])('answers no candidate when the state is %s', async (_label, operations) => {
    if (operations.length > 0) await writeMemory(operations, 'focus-candidats');
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/focus/candidates', { cookie: await signIn() });
    expect(await response.json()).toStrictEqual({ generatedAt: null, candidates: [] });
  });

  it.each(WRITE_METHODS)('never writes the candidates through %s', async (method) => {
    await writeMemory(
      [{ op: 'state.set', key: 'focus_candidats', value: CANDIDATES }],
      'focus-candidats',
    );
    const { app } = buildTestContext();
    const cookie = await signIn();
    const before = await (await requestJson(app, '/api/focus/candidates', { cookie })).text();
    const response = await requestJson(app, '/api/focus/candidates', {
      method,
      body: { items: [] },
      cookie,
    });
    expect(response.status).toBe(404);
    const after = await (await requestJson(app, '/api/focus/candidates', { cookie })).text();
    expect(after).toBe(before);
    expect(after).toContain('Livrer la revue Atlas');
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/focus/candidates')).status).toBe(401);
  });
});
