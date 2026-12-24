import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn, TEST_SECRETS } from '../../../test/app-utils';
import { runWithWritesToTableHeld, truncateAllTables } from '../../../test/database-utils';
import { readMemoryEvents, seedMemoryInDatabase } from '../../../test/memory-fixture';

const DRAFT_SLUG = '2026-10-04-cafe';
const DRAFT_PAGE = `etat/brouillons/${DRAFT_SLUG}`;
const AGENT = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };

beforeEach(async () => {
  await truncateAllTables();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-05T08:00:00Z'));
  return () => {
    vi.useRealTimers();
  };
});

// @FollowsBlueprint test-back-e2e
describe('the draft routes', () => {
  beforeEach(async () => {
    await seedMemoryInDatabase();
  });

  it('lists the stored drafts and changes their status in the memory', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const listed: { items: unknown[] } = await (
      await requestJson(app, '/api/drafts', { cookie })
    ).json();
    expect(listed.items).toEqual([
      {
        slug: '2026-10-04-cafe',
        channel: 'gmail',
        recipients: [{ name: 'Alice Martin', page: 'second-brain/personnes/alice-martin' }],
        subject: 'Un café ?',
        status: 'pret',
        createdOn: '2026-10-04',
        body: 'Bonjour Alice, un café la semaine prochaine ?',
        pageTitles: { 'second-brain/personnes/alice-martin': 'Alice Martin' },
      },
    ]);
    const sent = await requestJson(app, '/api/drafts/2026-10-04-cafe', {
      method: 'PATCH',
      body: { status: 'envoye' },
      cookie,
    });
    expect(await sent.json()).toMatchObject({ status: 'envoye', sentOn: '2026-10-05' });
    const conflict = await requestJson(app, '/api/drafts/2026-10-04-cafe', {
      method: 'PATCH',
      body: { status: 'abandonne' },
      cookie,
    });
    expect(conflict.status).toBe(409);
    const undone = await requestJson(app, '/api/drafts/2026-10-04-cafe', {
      method: 'PATCH',
      body: { status: 'pret' },
      cookie,
    });
    const ready: { status: string; sentOn?: string } = await undone.json();
    expect(ready.status).toBe('pret');
    expect(ready.sentOn).toBeUndefined();
  });

  it('lets one of two status changes sent together win, and refuses the other', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const change = async (status: string) =>
      await requestJson(app, `/api/drafts/${DRAFT_SLUG}`, {
        method: 'PATCH',
        body: { status },
        cookie,
      });
    const answers = await runWithWritesToTableHeld('memory_draft', 2, () =>
      Promise.all([change('envoye'), change('abandonne')]),
    );
    const statuses = answers.map((answer) => answer.status);
    expect(statuses.toSorted((left, right) => left - right)).toStrictEqual([200, 409]);
    const refused = answers.find((answer) => answer.status === 409);
    expect(await refused?.json()).toStrictEqual({ error: 'Ce brouillon a déjà changé de statut.' });
    const events = (await readMemoryEvents()).filter((event) => event.actor === 'pwa');
    expect(events).toHaveLength(1);
  });

  it('answers 404 for a draft the memory does not hold', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/drafts/inconnu', {
      method: 'PATCH',
      body: { status: 'envoye' },
      cookie: await signIn(),
    });
    expect(response.status).toBe(404);
  });

  it('refuses a status that is not one', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/drafts/2026-10-04-cafe', {
      method: 'PATCH',
      body: { status: 'publie' },
      cookie: await signIn(),
    });
    expect(response.status).toBe(400);
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/drafts')).status).toBe(401);
  });
});

async function deleteDraft(slug: string, cookie: string): Promise<Response> {
  const { app } = buildTestContext();
  return await requestJson(app, `/api/drafts/${slug}`, { method: 'DELETE', cookie });
}

describe('DELETE /api/drafts/:slug', () => {
  beforeEach(async () => {
    await seedMemoryInDatabase();
  });

  it('flags the draft removed with one pwa event, and every reader then reads it as absent', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    const deleted = await deleteDraft(DRAFT_SLUG, cookie);
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toStrictEqual({ ok: true });

    const events = await readMemoryEvents();
    expect(
      events.filter((event) => event.actor === 'pwa').map((event) => event.operation),
    ).toStrictEqual(['draft.delete']);
    const listed: { items: unknown[] } = await (
      await requestJson(app, '/api/drafts', { cookie })
    ).json();
    expect(listed.items).toStrictEqual([]);
    expect(await (await requestJson(app, '/api/today', { cookie })).json()).toMatchObject({
      readyDraftCount: 0,
    });
    const status = await requestJson(app, `/api/drafts/${DRAFT_SLUG}`, {
      method: 'PATCH',
      body: { status: 'envoye' },
      cookie,
    });
    expect(status.status).toBe(404);
    const page = await requestJson(app, `/api/agent/page?slug=${DRAFT_PAGE}`, { headers: AGENT });
    expect(page.status).toBe(404);
    const exported: { tables: { memory_draft: { slug: string; removed: boolean | null }[] } } =
      await (await requestJson(app, '/api/agent/export', { headers: AGENT })).json();
    expect(exported.tables.memory_draft).toMatchObject([{ slug: DRAFT_PAGE, removed: true }]);
  });

  it('deletes the draft in the memory alone, calling no outside service', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const deleted = await deleteDraft(DRAFT_SLUG, await signIn());
    vi.unstubAllGlobals();
    expect(deleted.status).toBe(200);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('answers 404 for a draft already deleted, and writes no second event', async () => {
    const cookie = await signIn();
    await deleteDraft(DRAFT_SLUG, cookie);
    const again = await deleteDraft(DRAFT_SLUG, cookie);
    expect(again.status).toBe(404);
    expect(await again.json()).toStrictEqual({ error: 'Brouillon introuvable.' });
    const events = await readMemoryEvents();
    expect(events.filter((event) => event.operation === 'draft.delete')).toHaveLength(1);
  });

  it('answers 404 for a draft the memory does not hold', async () => {
    const response = await deleteDraft('inconnu', await signIn());
    expect(response.status).toBe(404);
    expect(await response.json()).toStrictEqual({ error: 'Brouillon introuvable.' });
  });

  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, `/api/drafts/${DRAFT_SLUG}`, { method: 'DELETE' });
    expect(response.status).toBe(401);
  });
});
