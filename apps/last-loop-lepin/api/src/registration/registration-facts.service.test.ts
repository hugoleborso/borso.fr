import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import {
  postJson,
  REGISTRATION_EDITION,
  seedRegistrationEdition,
  SHOTGUN_OPENS_AT,
  signInRunner,
} from '../../../test/registration-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import { CURRENT_WAIVER_VERSION } from './waiver-text.core';
import { withdrawRequest } from './registration-facts.service';
import type * as RegistrationRepository from './registration.repository';
import { updateShotgunRequest } from './registration.repository';
import { shotgunRequestsTable } from './registration.schema';

vi.mock('./registration.repository', async (importOriginal) => {
  const repository = await importOriginal<typeof RegistrationRepository>();
  return { ...repository, updateShotgunRequest: vi.fn(repository.updateShotgunRequest) };
});

const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);

// @FollowsBlueprint test-repository-integration
describe('settleRequestOfExistingEdition', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: AFTER_OPENING });
    await truncateAllTables();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('names each changed field once when a conflict abort replays the transaction', async () => {
    await seedRegistrationEdition();
    const app = createApp();
    await postJson(app, '/api/shotgun-requests', await signInRunner(app, 'camille'), {
      editionSlug: REGISTRATION_EDITION,
      kind: 'solo',
    });
    const [request] = await getDatabase().select().from(shotgunRequestsTable);
    if (request === undefined) throw new Error('the click stored no request');
    const conflict = Object.assign(new Error('change conflicts'), { code: '40001' });
    vi.mocked(updateShotgunRequest).mockClear().mockRejectedValueOnce(conflict);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    const settled = await runInWideEvent(
      {},
      async () => await withdrawRequest(request.id, AFTER_OPENING),
    );

    expect(updateShotgunRequest).toHaveBeenCalledTimes(2);
    expect(settled).toStrictEqual({
      before: expect.objectContaining({ id: request.id, withdrawnAt: null }),
      after: expect.objectContaining({ id: request.id, withdrawnAt: AFTER_OPENING }),
    });
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toMatchObject({
      'registration.changed': ['withdrawnAt', 'runnerSlug'],
    });
  });
});

describe('acceptWaiver', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps an edition the client typed out of the event when it matches none', async () => {
    await truncateAllTables();
    const app = createApp();
    const cookie = await signInRunner(app, 'camille');
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    const answer = await postJson(app, '/api/me/waiver', cookie, {
      editionSlug: 'ada-lovelace',
      textVersion: CURRENT_WAIVER_VERSION,
    });

    expect(answer.status).toBe(404);
    const events = write.mock.calls.map(([line]) => String(line)).join('');
    expect(events).toContain('/api/me/waiver');
    expect(events).not.toContain('ada-lovelace');
  });
});
