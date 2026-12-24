import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { requestJson, signIn, buildTestContext } from '../../test/app-utils';
import { truncateAllTables } from '../../test/database-utils';
import { seedMemoryInDatabase } from '../../test/memory-fixture';

describe('the talos api', () => {
  it('answers the health check without a session', async () => {
    const response = await createApp().request('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});

describe('the paths of the former assistant connector', () => {
  it.each([
    ['POST', '/mcp'],
    ['GET', '/.well-known/oauth-authorization-server'],
    ['GET', '/.well-known/oauth-protected-resource'],
    ['GET', '/oauth/authorize'],
    ['POST', '/oauth/register'],
    ['POST', '/oauth/token'],
    ['GET', '/api/oauth/grants'],
  ])('answers 404 to %s %s', async (method, path) => {
    const response = await createApp().request(path, { method });
    expect(response.status).toBe(404);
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
        'service.name': 'talos-api',
        'event.kind': 'http',
        'http.route': '/api/health',
        'http.response.status_code': 200,
        outcome: 'success',
      }),
    ]);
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
  });

  it('tells how many drafts were stored and listed, and nothing they say', async () => {
    await seedMemoryInDatabase();
    const { app } = buildTestContext();
    const cookie = await signIn();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await requestJson(app, '/api/drafts', { cookie });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'http.route': '/api/drafts',
        'draft.stored': 1,
        'draft.listed': 1,
        outcome: 'success',
      }),
    );
    expect(JSON.stringify(readEvents(write))).not.toMatch(/alice|cafe/i);
  });
});
