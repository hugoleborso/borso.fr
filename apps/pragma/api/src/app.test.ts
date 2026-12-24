import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildAuthenticatedApp, jsonRequest } from '../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../test/database-utils';
import { createApp } from './app';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const createdSongSchema = z.object({ song: z.object({ id: z.guid() }) });

describe('createApp — the seeding route is reachable only where ALLOW_TEST_SEED is exactly "1"', () => {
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

  it('leaves /api/__test/seed unmounted when ALLOW_TEST_SEED is absent, which is how the prod Lambda runs', async () => {
    const app = createApp();
    const response = await app.request('/api/__test/seed', { method: 'POST' });
    expect(response.status).toBe(404);
  });

  it('leaves /api/__test/seed unmounted when ALLOW_TEST_SEED carries any value other than "1"', async () => {
    process.env[TEST_SEED_FLAG] = 'true';
    const app = createApp();
    const response = await app.request('/api/__test/seed', { method: 'POST' });
    expect(response.status).toBe(404);
  });

  it('mounts /api/__test/seed only when ALLOW_TEST_SEED is exactly "1", which PreviewableApp sets on non-prod Lambdas alone', async () => {
    process.env[TEST_SEED_FLAG] = '1';
    const app = createApp();
    const response = await app.request('/api/__test/seed?fixture=basic-band', {
      method: 'POST',
    });
    expect(response.status).not.toBe(404);
  });

  it('serves /api/health whatever ALLOW_TEST_SEED holds', async () => {
    const app = createApp();
    const response = await app.request('/api/health');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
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
    await truncateAllTables(testDatabase());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tells the member, the song and the fields it changed, and never the title', async () => {
    const band = await buildAuthenticatedApp('Hugo');
    const created = await jsonRequest(band.app, '/api/songs', {
      method: 'POST',
      cookieHeader: band.cookieHeader,
      body: { title: 'Zombie', artist: 'The Cranberries', status: 'rehearsed' },
    });
    const { song } = createdSongSchema.parse(await created.json());
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await jsonRequest(band.app, `/api/songs/${song.id}`, {
      method: 'PUT',
      cookieHeader: band.cookieHeader,
      body: { title: 'Linger' },
    });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'member.id': expect.any(String),
        'song.id': song.id,
        'song.changed': ['title'],
        outcome: 'success',
      }),
    );
    expect(JSON.stringify(readEvents(write))).not.toMatch(/linger|zombie|hugo/i);
  });
});
