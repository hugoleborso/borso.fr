import * as Sentry from '@sentry/aws-serverless';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { organiserSessionCookie, truncateAllTables } from '../../test/database-utils';
import { makeEdition } from '../../test/fixtures';
import { didInsertEdition } from './edition/edition.repository';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';

// @FollowsBlueprint test-back-e2e
describe('createApp — test-seed routing flag', () => {
  const originalFlag = process.env[TEST_SEED_FLAG];

  beforeAll(() => {
    delete process.env[TEST_SEED_FLAG];
  });

  afterAll(() => {
    if (originalFlag === undefined) {
      delete process.env[TEST_SEED_FLAG];
    } else {
      process.env[TEST_SEED_FLAG] = originalFlag;
    }
  });

  afterEach(() => {
    delete process.env[TEST_SEED_FLAG];
  });

  it('returns 404 on /api/__test/seed when the flag is absent', async () => {
    const app = createApp();
    const response = await app.request('/api/__test/seed', { method: 'POST' });
    expect(response.status).toBe(404);
  });

  it('returns 404 on /api/__test/seed when the flag is set to a non-"1" value', async () => {
    process.env[TEST_SEED_FLAG] = 'true';
    const app = createApp();
    const response = await app.request('/api/__test/seed', { method: 'POST' });
    expect(response.status).toBe(404);
  });

  it('mounts /api/__test/seed (non-404) when the flag is "1"', async () => {
    process.env[TEST_SEED_FLAG] = '1';
    const app = createApp();
    const response = await app.request('/api/__test/seed?fixture=race-down-to-one-survivor', {
      method: 'POST',
    });
    expect(response.status).not.toBe(404);
  });

  it('always serves /api/health', async () => {
    const app = createApp();
    const response = await app.request('/api/health');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
  });
});

describe('createApp — wide event', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes one wide event for a request through the composition root', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request('/api/health');

    const writtenEvents = write.mock.calls.map(([line]) => {
      const writtenEvent: unknown = JSON.parse(String(line));
      return writtenEvent;
    });
    expect(writtenEvents).toEqual([
      expect.objectContaining({
        'service.name': 'last-loop-lepin-api',
        'event.kind': 'http',
        'http.route': '/api/health',
        'http.response.status_code': 200,
        outcome: 'success',
      }),
    ]);
  });

  it('answers 500 and records the failure when a route throws past every middleware', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const app = createApp();
    app.get('/api/always-fails', () => {
      throw new Error('route failed');
    });

    const response = await app.request('/api/always-fails');

    expect(response.status).toBe(500);
    expect(await response.text()).toBe('Internal Server Error');
    const writtenEvents = write.mock.calls.map(([line]) => {
      const writtenEvent: unknown = JSON.parse(String(line));
      return writtenEvent;
    });
    expect(writtenEvents).toEqual([
      expect.objectContaining({ 'http.response.status_code': 500, outcome: 'failed' }),
    ]);
  });
});

describe('createApp — unhandled error report', () => {
  const reportedFailures: (string | undefined)[] = [];
  const client = new Sentry.NodeClient({
    dsn: 'https://public-key@example.invalid/1',
    integrations: [],
    stackParser: Sentry.defaultStackParser,
    transport: (options) => Sentry.createTransport(options, () => Promise.resolve({})),
    beforeSend: (event) => {
      reportedFailures.push(event.exception?.values?.[0]?.value);
      return null;
    },
  });

  beforeAll(() => {
    Sentry.setCurrentClient(client);
    client.init();
  });

  afterAll(async () => {
    Sentry.getCurrentScope().setClient(undefined);
    await client.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports a route that throws past every middleware to Sentry once', async () => {
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const app = createApp();
    app.get('/api/always-fails', () => {
      throw new Error('route failed');
    });

    const response = await app.request('/api/always-fails');
    await Sentry.flush();

    expect(response.status).toBe(500);
    expect(reportedFailures).toStrictEqual(['route failed']);
  });
});

function readEvents(write: { readonly mock: { readonly calls: readonly unknown[][] } }): unknown[] {
  return write.mock.calls.map(([line]) => {
    const writtenEvent: unknown = JSON.parse(String(line));
    return writtenEvent;
  });
}

describe('createApp — business context of the wide event', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    ['DELETE', '/api/admin/punches/c0ffee00-1111-4222-8333-444455556666', 'punch-not-found'],
    ['DELETE', '/api/admin/editions/hugo', 'edition-not-found'],
    ['DELETE', '/api/admin/editions/lepin-2026', 'edition-already-started'],
    ['GET', '/api/standings/hugo', 'edition-not-found'],
    ['GET', '/api/editions/hugo/state', 'edition-not-found'],
    ['GET', '/api/editions/lepin-2026/runners/hugo', 'runner-not-found'],
  ])('says why %s %s is refused, in one enumerated word', async (method, path, reason) => {
    await didInsertEdition(makeEdition({ status: 'live' }));
    const cookie = await organiserSessionCookie();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request(path, { method, headers: { cookie } });

    expect(readEvents(write)).toStrictEqual([
      expect.objectContaining({ outcome: 'refused', 'refusal.reason': reason }),
    ]);
  });

  it('says a signed-out runner is refused for want of a session', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request('/api/me/profile');

    expect(readEvents(write)).toStrictEqual([
      expect.objectContaining({ outcome: 'refused', 'refusal.reason': 'sign-in-required' }),
    ]);
  });

  it.each([
    [
      '/api/admin/runners',
      { slug: 'carla-martin', displayName: 'Carla Martin', bib: 3 },
      'refused',
    ],
    [
      '/api/admin/media/presign',
      { runnerSlug: 'carla-martin', contentType: 'image/jpeg' },
      'success',
    ],
  ])(
    'keeps an edition slug that matched no edition out of the event of %s',
    async (path, body, outcome) => {
      vi.stubEnv('PHOTOS_BUCKET', 'lastloop-test-bucket');
      vi.stubEnv('AWS_ACCESS_KEY_ID', 'AKIA-TEST');
      vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'TEST-SECRET-KEY-LONG-ENOUGH-FOR-SIGV4');
      const cookie = await organiserSessionCookie();
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

      await createApp().request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ editionSlug: 'ada-lovelace', ...body }),
      });

      expect(readEvents(write)).toStrictEqual([
        expect.objectContaining({ 'http.route': path, outcome }),
      ]);
      expect(JSON.stringify(readEvents(write))).not.toContain('ada-lovelace');
    },
  );

  it('tells the bib decision of a new runner, and never the runner', async () => {
    await didInsertEdition(makeEdition({ status: 'setup' }));
    const cookie = await organiserSessionCookie();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request('/api/admin/runners', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        editionSlug: 'lepin-2026',
        slug: 'carla-martin',
        displayName: 'Carla Martin',
        bib: 3,
      }),
    });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'http.route': '/api/admin/runners',
        'runner.has_bib': true,
        'auth.is_organiser': true,
        outcome: 'success',
      }),
    );
    expect(JSON.stringify(readEvents(write))).not.toMatch(/carla|google-sub/i);
  });
});
