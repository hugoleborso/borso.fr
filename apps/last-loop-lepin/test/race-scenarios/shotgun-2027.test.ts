import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../../api/src/app';
import { listRegistrations } from '../../api/src/registration/admin-registration.service';
import { openConnectionsForConcurrentRequests, truncateAllTables } from '../database-utils';
import {
  postJson,
  REGISTRATION_EDITION,
  seedRegistrationEdition,
  SHOTGUN_OPENS_AT,
  signInRunner,
} from '../registration-utils';

const CLICKS = 100;
const SOLO_SEATS = 50;
const MILLISECONDS_BETWEEN_CLICK_TIMES = 7;

const clickSchema = z.object({
  registration: z.object({ requestId: z.string(), status: z.string() }),
});

// @FollowsBlueprint test-scenario-e2e
describe('shotgun 2027, 100 clicks at the opening', () => {
  const app = createApp();

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    vi.setSystemTime(SHOTGUN_OPENS_AT);
    await truncateAllTables();
    await seedRegistrationEdition({ soloSeats: SOLO_SEATS });
  });

  it('records every click once, seats exactly 50 and ranks the rest by time then id', async () => {
    const cookies = await Promise.all(
      Array.from({ length: CLICKS }, async (_unused, index) =>
        signInRunner(app, `runner-${index}`),
      ),
    );
    await openConnectionsForConcurrentRequests();
    vi.setSystemTime(new Date(SHOTGUN_OPENS_AT.getTime() + MILLISECONDS_BETWEEN_CLICK_TIMES));

    const answers = await Promise.all(
      cookies.map(async (cookie) =>
        postJson(app, '/api/shotgun-requests', cookie, {
          editionSlug: REGISTRATION_EDITION,
          kind: 'solo',
        }),
      ),
    );
    expect(answers.map((answer) => answer.status)).toEqual(Array(CLICKS).fill(201));
    await Promise.all(answers.map(async (answer) => clickSchema.parse(await answer.json())));

    const rows = await listRegistrations(REGISTRATION_EDITION, new Date());
    expect(rows).toHaveLength(CLICKS);
    expect(rows.filter((row) => row.status === 'holding')).toHaveLength(SOLO_SEATS);
    expect(rows.map((row) => row.rank)).toEqual(
      Array.from({ length: CLICKS }, (_unused, index) => index + 1),
    );
    expect(rows.slice(0, SOLO_SEATS).every((row) => row.status === 'holding')).toBe(true);
    expect(new Set(rows.map((row) => row.paymentReference)).size).toBe(CLICKS);
  });
});
