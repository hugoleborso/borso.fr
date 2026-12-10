import { beforeEach, describe, expect, it } from 'vitest';
import {
  seedAdminCredentials,
  TEST_ADMIN_PIN,
  truncateAllTables,
} from '../../../test/database-utils';
import { findValidSession } from './auth.repository';
import { AuthDeniedError, login, logout, verifySession } from './auth.service';

// @FollowsBlueprint test-repository-integration
describe('auth.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await seedAdminCredentials();
  });

  it('returns a session id and persists the session row on the correct PIN', async () => {
    const now = new Date('2026-09-19T06:00:00+02:00');
    const attempt = await login({ pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.1' }, now);
    expect(attempt.sessionId).toHaveLength(64);
    expect(attempt.expiresAt.getTime()).toBeGreaterThan(now.getTime());
    const persisted = await findValidSession(attempt.sessionId, now);
    expect(persisted?.id).toBe(attempt.sessionId);
  });

  it('throws AuthDeniedError("invalid-pin") on wrong PIN', async () => {
    await expect(login({ pin: 'wrong', ipAddress: '10.0.0.2' }, new Date())).rejects.toBeInstanceOf(
      AuthDeniedError,
    );
  });

  it('throws AuthDeniedError("rate-limited") past 5 failures', async () => {
    const now = new Date('2026-09-19T06:00:00+02:00');
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login({ pin: 'wrong', ipAddress: '10.0.0.3' }, now).catch(() => undefined);
    }
    await expect(login({ pin: 'wrong', ipAddress: '10.0.0.3' }, now)).rejects.toMatchObject({
      reason: 'rate-limited',
    });
  });

  it('counts failed logins over five minutes, then lets the address try again', async () => {
    const firstAttempt = new Date('2026-09-19T06:00:00+02:00');
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login({ pin: 'wrong', ipAddress: '10.0.0.7' }, firstAttempt).catch(() => undefined);
    }
    const justInsideTheWindow = new Date('2026-09-19T06:04:59.999+02:00');
    await expect(
      login({ pin: 'wrong', ipAddress: '10.0.0.7' }, justInsideTheWindow),
    ).rejects.toMatchObject({ reason: 'rate-limited' });

    const fiveMinutesAfterTheFirst = new Date('2026-09-19T06:05:00+02:00');
    const attempt = await login(
      { pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.7' },
      fiveMinutesAfterTheFirst,
    );
    expect(attempt.sessionId).toHaveLength(64);
  });

  it('keeps an organiser signed in for 12 hours after login, and not a millisecond more', async () => {
    const now = new Date('2026-09-19T06:00:00+02:00');
    const attempt = await login({ pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.8' }, now);
    const twelveHoursLater = new Date('2026-09-19T18:00:00+02:00');
    expect(attempt.expiresAt).toEqual(twelveHoursLater);
    expect(
      await verifySession(attempt.sessionId, new Date(twelveHoursLater.getTime() - 1)),
    ).not.toBeNull();
    expect(await verifySession(attempt.sessionId, twelveHoursLater)).toBeNull();
  });

  it('throws AuthDeniedError("misconfigured") when admin_credentials is empty', async () => {
    await truncateAllTables();
    await expect(
      login({ pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.4' }, new Date()),
    ).rejects.toMatchObject({ reason: 'misconfigured' });
  });

  it('verifySession returns null for unknown ids and for expired sessions', async () => {
    const now = new Date('2026-09-19T06:00:00+02:00');
    const attempt = await login({ pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.5' }, now);
    const live = await verifySession(attempt.sessionId, now);
    expect(live?.id).toBe(attempt.sessionId);
    const tooLate = new Date(attempt.expiresAt.getTime() + 1);
    const expired = await verifySession(attempt.sessionId, tooLate);
    expect(expired).toBeNull();
    const missing = await verifySession('no-such-id', now);
    expect(missing).toBeNull();
  });

  it('logout deletes the session so subsequent verify returns null', async () => {
    const now = new Date('2026-09-19T06:00:00+02:00');
    const attempt = await login({ pin: TEST_ADMIN_PIN, ipAddress: '10.0.0.6' }, now);
    await logout(attempt.sessionId);
    const after = await verifySession(attempt.sessionId, now);
    expect(after).toBeNull();
  });
});
