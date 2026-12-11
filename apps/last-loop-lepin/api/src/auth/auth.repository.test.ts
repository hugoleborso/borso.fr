import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import {
  createSession,
  deleteSession,
  findSessionAccount,
  purgeExpiredSessions,
  upsertAccountIdentity,
} from './auth.repository';

const NOW = new Date('2027-01-17T11:00:00Z');
const ONE_MINUTE_MILLISECONDS = 60_000;
const CAMILLE = { id: 'google-sub-camille', email: 'camille@example.fr', displayName: 'Camille' };

function sessionFor(id: string, expiresAt: Date) {
  return { id, accountId: CAMILLE.id, expiresAt, createdAt: NOW };
}

// @FollowsBlueprint test-repository-integration
describe('auth.repository', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await upsertAccountIdentity(CAMILLE, NOW);
  });

  it('finds the account behind an unexpired session', async () => {
    await createSession(
      sessionFor('session-live', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)),
    );
    expect(await findSessionAccount('session-live', NOW)).toEqual(CAMILLE);
  });

  it('finds nothing behind an expired or unknown session', async () => {
    await createSession(
      sessionFor('session-dead', new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS)),
    );
    expect(await findSessionAccount('session-dead', NOW)).toBeNull();
    expect(await findSessionAccount('no-such-session', NOW)).toBeNull();
  });

  it('keeps one account per Google subject and refreshes its email and name', async () => {
    await upsertAccountIdentity({ ...CAMILLE, email: 'camille@new.fr', displayName: 'Cam' }, NOW);
    await createSession(sessionFor('session-a', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)));
    expect(await findSessionAccount('session-a', NOW)).toEqual({
      id: CAMILLE.id,
      email: 'camille@new.fr',
      displayName: 'Cam',
    });
  });

  it('deleteSession signs the session out', async () => {
    await createSession(sessionFor('session-b', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)));
    await deleteSession('session-b');
    expect(await findSessionAccount('session-b', NOW)).toBeNull();
  });

  it('purgeExpiredSessions drops only the sessions whose expiry has passed', async () => {
    await createSession(
      sessionFor('session-live', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)),
    );
    await createSession(
      sessionFor('session-dead', new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS)),
    );
    await purgeExpiredSessions(NOW);
    expect(await findSessionAccount('session-live', NOW)).not.toBeNull();
    const beforeAnySessionCouldExpire = new Date(0);
    expect(await findSessionAccount('session-dead', beforeAnySessionCouldExpire)).toBeNull();
  });
});
