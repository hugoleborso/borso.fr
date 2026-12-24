import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { readMemoryEvents, seedMemoryInDatabase, writeMemory } from '../../../test/memory-fixture';

beforeEach(async () => {
  await truncateAllTables();
});

function openCommitmentDueOn(slug: string, dueDay: string): unknown {
  return {
    op: 'commitment.upsert',
    slug,
    due: dueDay,
    status: 'ouvert',
    attributes: Object.fromEntries([
      ['type', 'engagement'],
      ['statut', 'ouvert'],
      ['echeance', dueDay],
    ]),
    body: '',
  };
}

afterEach(() => {
  vi.useRealTimers();
});

// @FollowsBlueprint test-back-e2e
describe('GET /api/commitments', () => {
  it('lists the open stored commitments only', async () => {
    await seedMemoryInDatabase();
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/commitments', { cookie: await signIn() });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [
        {
          path: 'engagements/2026-10-07-devis-acme',
          title: 'Envoyer le devis à Acme',
          direction: 'owed',
          counterpart: 'second-brain/personnes/alice-martin',
          action: 'Envoyer le devis',
          dueDate: '2026-10-07',
          pageTitles: { 'second-brain/personnes/alice-martin': 'Alice Martin' },
        },
      ],
    });
  });

  it('lists the week ahead before the overdue, today read in Paris', async () => {
    await writeMemory(
      [
        openCommitmentDueOn('engagements/a-yesterday', '2026-10-26'),
        openCommitmentDueOn('engagements/b-today', '2026-10-27'),
      ],
      'commitments',
    );
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-26T23:30:00Z'));
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/commitments', { cookie: await signIn() });
    const body: unknown = await response.json();
    expect(body).toMatchObject({
      items: [{ path: 'engagements/b-today' }, { path: 'engagements/a-yesterday' }],
    });
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/commitments');
    expect(response.status).toBe(401);
  });
});

const SEEDED_COMMITMENT = 'engagements/2026-10-07-devis-acme';

async function deleteCommitment(path: string, cookie?: string): Promise<Response> {
  const { app } = buildTestContext();
  return await requestJson(app, `/api/commitments/${path}`, {
    method: 'DELETE',
    ...(cookie === undefined ? {} : { cookie }),
  });
}

describe('DELETE /api/commitments/:path', () => {
  beforeEach(async () => {
    await seedMemoryInDatabase();
  });

  it('deletes the commitment with one pwa event, and it leaves the lists and the counts', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const deleted = await deleteCommitment(SEEDED_COMMITMENT, cookie);
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toStrictEqual({ ok: true });
    const events = await readMemoryEvents();
    expect(
      events.filter((event) => event.actor === 'pwa').map((event) => event.operation),
    ).toStrictEqual(['commitment.delete']);
    expect(await (await requestJson(app, '/api/commitments', { cookie })).json()).toStrictEqual({
      items: [],
    });
    expect(await (await requestJson(app, '/api/today', { cookie })).json()).toMatchObject({
      commitmentCounts: { owed: 0, awaited: 0 },
    });
  });

  it('answers 404 for a path that names no commitment, and for one already deleted', async () => {
    const cookie = await signIn();
    const unknown = await deleteCommitment('engagements/inconnu', cookie);
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toStrictEqual({ error: 'Engagement introuvable.' });
    await deleteCommitment(SEEDED_COMMITMENT, cookie);
    const again = await deleteCommitment(SEEDED_COMMITMENT, cookie);
    expect(again.status).toBe(404);
    const events = await readMemoryEvents();
    expect(events.filter((event) => event.operation === 'commitment.delete')).toHaveLength(1);
  });

  it('refuses a request without a session', async () => {
    const response = await deleteCommitment(SEEDED_COMMITMENT);
    expect(response.status).toBe(401);
  });
});
