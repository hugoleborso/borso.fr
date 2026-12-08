import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, signIn } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { seedMemoryInDatabase } from '../../../test/memory-fixture';

beforeEach(async () => {
  await truncateAllTables();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-05T08:00:00Z'));
  return () => {
    vi.useRealTimers();
  };
});

// @FollowsBlueprint test-back-e2e
describe('GET /api/today', () => {
  it('answers zero counts and no scan on an empty memory', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/today', { cookie: await signIn() });
    expect(await response.json()).toEqual({
      pendingProposalCount: 0,
      commitmentCounts: { owed: 0, awaited: 0 },
      readyDraftCount: 0,
      reconnectCount: 0,
      lastRuns: null,
    });
  });

  it('counts what the badges and the memory tiles show, and reads the last scan', async () => {
    await seedMemoryInDatabase();
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/today', { cookie: await signIn() });
    expect(await response.json()).toEqual({
      pendingProposalCount: 2,
      commitmentCounts: { owed: 1, awaited: 0 },
      readyDraftCount: 1,
      reconnectCount: 3,
      lastRuns: {
        scan: { at: '2026-10-05T03:24:10+02:00', trigger: 'nuit', failedSources: ['Strava'] },
        macCollection: null,
      },
    });
  });
});
