import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { organiserSessionCookie, truncateAllTables } from '../../../test/database-utils';
import { makeEdition, makeRunner } from '../../../test/fixtures';
import { MAXIMUM_RUNNER_NAME_LENGTH } from '@domain/runner-limits.core';
import { getDatabase } from '../database/client';
import { createApp } from '../app';
import { didInsertEdition } from '../edition/edition.repository';
import { didInsertRunner } from './runner.repository';
import { runnerSlugSchema } from './runner.schema';

const runnerEnvelopeSchema = z.object({
  runner: z.object({
    editionSlug: z.string(),
    slug: z.string(),
    displayName: z.string(),
    photoKey: z.string().nullable(),
    photoUrl: z.string().nullable(),
    bib: z.number().nullable(),
  }),
});

const runnersListSchema = z.object({
  runners: z.array(
    z.object({
      slug: z.string(),
      displayName: z.string(),
      photoUrl: z.string().nullable(),
    }),
  ),
});

const conflictSchema = z.object({ reason: z.string() });

async function adminCookie(): Promise<string> {
  return organiserSessionCookie();
}

// @FollowsBlueprint test-back-e2e
describe('runner controller', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
    await didInsertEdition(makeEdition({ status: 'setup' }));
  });

  it('creates a runner and surfaces it in the public list', async () => {
    const cookie = await adminCookie();
    const create = await app.request('/api/admin/runners', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        editionSlug: 'lepin-2026',
        displayName: 'Carla',
        bib: 3,
      }),
    });
    expect(create.status).toBe(201);
    runnerEnvelopeSchema.parse(await create.json());

    const list = await app.request('/api/editions/lepin-2026/runners');
    expect(list.status).toBe(200);
    const body = runnersListSchema.parse(await list.json());
    expect(body.runners.map((entry) => entry.slug)).toContain('carla');
  });

  it('accepts every name the form accepts, each under a valid slug of its own', async () => {
    const cookie = await adminCookie();
    const names = [
      'W'.repeat(MAXIMUM_RUNNER_NAME_LENGTH),
      `${'W'.repeat(MAXIMUM_RUNNER_NAME_LENGTH - 1)}X`,
      '⚽🏃',
      '🦊🦊',
      '李 A',
      'Dora',
      'Dora',
    ];
    const slugs: string[] = [];
    for (const [index, displayName] of names.entries()) {
      const answer = await app.request('/api/admin/runners', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ editionSlug: 'lepin-2026', displayName, bib: index + 1 }),
      });
      expect([displayName, answer.status]).toEqual([displayName, 201]);
      const { runner } = runnerEnvelopeSchema.parse(await answer.json());
      expect(runner.displayName).toBe(displayName);
      slugs.push(runnerSlugSchema.parse(runner.slug));
    }
    expect(slugs).toEqual([
      'w'.repeat(64),
      `${'w'.repeat(62)}-2`,
      'runner',
      'runner-2',
      'runner-3',
      'dora',
      'dora-2',
    ]);
  });

  it('returns 409 with reason bib-taken when another runner of the edition holds the bib', async () => {
    const cookie = await adminCookie();
    const create = (displayName: string) =>
      app.request('/api/admin/runners', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ editionSlug: 'lepin-2026', displayName, bib: 7 }),
      });
    expect((await create('hana')).status).toBe(201);
    const second = await create('ines');
    expect(second.status).toBe(409);
    expect(conflictSchema.parse(await second.json()).reason).toBe('bib-taken');
  });

  it('returns 404 when the edition of the new runner is gone', async () => {
    const cookie = await adminCookie();
    const refused = await app.request('/api/admin/runners', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        editionSlug: 'lepin-gone',
        displayName: 'Joan',
        bib: 3,
      }),
    });
    expect(refused.status).toBe(404);
    expect(await refused.json()).toEqual({ error: 'edition-not-found' });
  });

  it('requires admin cookie for write endpoints but not for read', async () => {
    const noCookieWrite = await app.request('/api/admin/runners', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ editionSlug: 'lepin-2026', displayName: 'Eve' }),
    });
    expect(noCookieWrite.status).toBe(401);

    const publicRead = await app.request('/api/editions/lepin-2026/runners');
    expect(publicRead.status).toBe(200);
  });

  it('serves a runner of an archived edition to anyone, by edition and slug', async () => {
    await didInsertEdition(
      makeEdition({ slug: 'lepin-2025', displayName: '2025', status: 'finished' }),
    );
    await didInsertRunner(
      getDatabase(),
      makeRunner('tanguy', { editionSlug: 'lepin-2025', displayName: 'Tanguy' }),
    );

    const response = await app.request('/api/editions/lepin-2025/runners/tanguy');

    expect(response.status).toBe(200);
    const body = runnerEnvelopeSchema.parse(await response.json());
    expect(body.runner).toMatchObject({ editionSlug: 'lepin-2025', displayName: 'Tanguy' });
  });

  it('returns 404 on unknown runner', async () => {
    const response = await app.request('/api/editions/lepin-2026/runners/ghost');
    expect(response.status).toBe(404);
  });

  describe('photoUrl composition', () => {
    let savedCdnHost: string | undefined;

    beforeEach(() => {
      savedCdnHost = process.env.PHOTOS_CDN_HOST;
    });

    afterEach(() => {
      if (savedCdnHost === undefined) {
        delete process.env.PHOTOS_CDN_HOST;
      } else {
        process.env.PHOTOS_CDN_HOST = savedCdnHost;
      }
    });

    it('exposes photoUrl composed from PHOTOS_CDN_HOST + photoKey on the GET endpoint', async () => {
      process.env.PHOTOS_CDN_HOST = 'photos-cdn.test.example';
      const cookie = await adminCookie();
      await app.request('/api/admin/runners', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          editionSlug: 'lepin-2026',
          displayName: 'Frida',
          photoKey: 'lepin-2026/frida/x.jpg',
          bib: 5,
        }),
      });
      const response = await app.request('/api/editions/lepin-2026/runners/frida');
      expect(response.status).toBe(200);
      const body = runnerEnvelopeSchema.parse(await response.json());
      expect(body.runner.photoUrl).toBe('https://photos-cdn.test.example/lepin-2026/frida/x.jpg');
    });

    it('exposes photoUrl=null when PHOTOS_CDN_HOST is unset', async () => {
      delete process.env.PHOTOS_CDN_HOST;
      const cookie = await adminCookie();
      await app.request('/api/admin/runners', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          editionSlug: 'lepin-2026',
          displayName: 'Gabi',
          photoKey: 'lepin-2026/gabi/x.jpg',
          bib: 6,
        }),
      });
      const response = await app.request('/api/editions/lepin-2026/runners/gabi');
      const body = runnerEnvelopeSchema.parse(await response.json());
      expect(body.runner.photoUrl).toBeNull();
    });
  });
});
