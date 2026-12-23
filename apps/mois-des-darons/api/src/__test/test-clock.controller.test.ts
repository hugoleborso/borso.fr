import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@api/app';
import { Browser, readMe } from '../../../test/account-utils';

const WANTED_NOW = '2027-01-15T12:00:00+01:00';

// @FollowsBlueprint test-back-e2e
describe('the test clock', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('moves the clock of the browser that asks and of no other, then gives the real one back', async () => {
    const tester = new Browser();
    const answer = await tester.request('PUT', '/api/__test/clock', { now: WANTED_NOW });
    expect(await answer.json()).toEqual({ now: '2027-01-15T11:00:00.000Z' });
    expect((await readMe(tester)).competition.now).toMatch(/^2027-01-15T11:00:/u);

    const before = Date.now();
    expect(Date.parse((await readMe(new Browser())).competition.now)).toBeGreaterThanOrEqual(
      before,
    );

    expect((await tester.request('DELETE', '/api/__test/clock')).status).toBe(204);
    const movedBackAt = Date.parse((await readMe(tester)).competition.now);
    expect(Math.abs(movedBackAt - Date.now())).toBeLessThan(60_000);
  });

  it('refuses a date with no offset', async () => {
    const response = await new Browser().request('PUT', '/api/__test/clock', {
      now: '2027-01-15T12:00:00',
    });
    expect(response.status).toBe(400);
  });

  it('does not exist in production, where a forged cookie changes nothing', async () => {
    vi.stubEnv('ALLOW_TEST_SEED', '');
    const visitor = new Browser(createApp());
    expect((await visitor.request('PUT', '/api/__test/clock', { now: WANTED_NOW })).status).toBe(
      404,
    );
    visitor.setCookie('mois_des_darons_test_clock', '9999999999');
    const shownNow = Date.parse((await readMe(visitor)).competition.now);
    expect(Math.abs(shownNow - Date.now())).toBeLessThan(60_000);
  });
});
