import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import {
  countSignInAttempt,
  createSession,
  deleteAccountSessions,
  didCreatePasswordAccount,
  didReplacePassword,
  findPasswordCredential,
  forgetSignInAttempts,
  isEmailHeldByGoogleAccount,
  purgeEndedSignInWindows,
  deleteSession,
  didUpdateAccountProfile,
  findAccountWithProfile,
  findSessionAccount,
  listAccountSummaries,
  purgeExpiredSessions,
  upsertGoogleAccountIdentity,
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
    await upsertGoogleAccountIdentity(CAMILLE, NOW);
  });

  it('finds the account behind an unexpired session', async () => {
    await createSession(
      sessionFor('session-live', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)),
    );
    expect(await findSessionAccount('session-live', NOW)).toEqual({
      ...CAMILLE,
      signInMethod: 'google',
    });
  });

  it('finds nothing behind an expired or unknown session', async () => {
    await createSession(
      sessionFor('session-dead', new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS)),
    );
    expect(await findSessionAccount('session-dead', NOW)).toBeNull();
    expect(await findSessionAccount('no-such-session', NOW)).toBeNull();
  });

  it('keeps one account per Google subject and refreshes its email and name', async () => {
    await upsertGoogleAccountIdentity(
      { ...CAMILLE, email: 'camille@new.fr', displayName: 'Cam' },
      NOW,
    );
    await createSession(sessionFor('session-a', new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS)));
    expect(await findSessionAccount('session-a', NOW)).toEqual({
      id: CAMILLE.id,
      email: 'camille@new.fr',
      displayName: 'Cam',
      signInMethod: 'google',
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

  it('keeps the profile a runner filled in when Google refreshes the name at the next sign-in', async () => {
    const profile = {
      birthDate: '1990-04-12',
      emergencyContactName: 'Dominique',
      emergencyContactPhone: '+33 6 00 00 00 00',
      phone: null,
      licenceOrPpsNumber: null,
    };
    expect(await didUpdateAccountProfile(CAMILLE.id, profile, NOW)).toBe(true);
    await upsertGoogleAccountIdentity({ ...CAMILLE, displayName: 'Camille R.' }, NOW);
    expect(await findAccountWithProfile(CAMILLE.id)).toEqual({
      ...CAMILLE,
      displayName: 'Camille R.',
      ...profile,
    });
  });

  it('updates no profile and finds no account behind an unknown subject', async () => {
    const profile = {
      birthDate: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      phone: null,
      licenceOrPpsNumber: null,
    };
    expect(await didUpdateAccountProfile('google-sub-ghost', profile, NOW)).toBe(false);
    expect(await findAccountWithProfile('google-sub-ghost')).toBeNull();
  });

  it('lists the identities of the accounts asked for, and nothing for an empty list', async () => {
    expect(await listAccountSummaries([CAMILLE.id, 'google-sub-ghost'])).toEqual([
      { ...CAMILLE, signInMethod: 'google' },
    ]);
    expect(await listAccountSummaries([])).toEqual([]);
  });

  it('finds a Google account by its email whatever its case, and never a password account', async () => {
    expect(await isEmailHeldByGoogleAccount('camille@example.fr')).toBe(true);
    await upsertGoogleAccountIdentity({ ...CAMILLE, email: ' Camille@Example.FR ' }, NOW);
    expect(await isEmailHeldByGoogleAccount('camille@example.fr')).toBe(true);
    await didCreatePasswordAccount(
      {
        identity: { id: 'uuid-lou', email: 'lou@example.fr', displayName: 'Lou' },
        passwordHash: 'h',
      },
      NOW,
    );
    expect(await isEmailHeldByGoogleAccount('lou@example.fr')).toBe(false);
  });

  it('creates one password account per email, and refuses the second with no account row', async () => {
    const first = {
      identity: { id: 'uuid-1', email: 'lou@example.fr', displayName: 'Lou' },
      passwordHash: 'h1',
    };
    const second = {
      identity: { id: 'uuid-2', email: 'lou@example.fr', displayName: 'Lou 2' },
      passwordHash: 'h2',
    };
    expect(await didCreatePasswordAccount(first, NOW)).toBe(true);
    expect(await didCreatePasswordAccount(second, NOW)).toBe(false);
    expect(await findPasswordCredential('lou@example.fr')).toEqual({
      email: 'lou@example.fr',
      accountId: 'uuid-1',
      passwordHash: 'h1',
      mustChoosePassword: false,
    });
    expect(await listAccountSummaries(['uuid-1', 'uuid-2'])).toEqual([
      { id: 'uuid-1', email: 'lou@example.fr', displayName: 'Lou', signInMethod: 'password' },
    ]);
  });

  it('replaces a password and its flag, and reports an email with no credential', async () => {
    await didCreatePasswordAccount(
      {
        identity: { id: 'uuid-1', email: 'lou@example.fr', displayName: 'Lou' },
        passwordHash: 'h1',
      },
      NOW,
    );
    expect(
      await didReplacePassword({
        email: 'lou@example.fr',
        passwordHash: 'h2',
        mustChoosePassword: true,
      }),
    ).toBe(true);
    expect(await findPasswordCredential('lou@example.fr')).toMatchObject({
      passwordHash: 'h2',
      mustChoosePassword: true,
    });
    expect(
      await didReplacePassword({
        email: 'nobody@example.fr',
        passwordHash: 'h',
        mustChoosePassword: true,
      }),
    ).toBe(false);
    expect(await findPasswordCredential('nobody@example.fr')).toBeNull();
  });

  it('deletes every session of one account and only of it', async () => {
    const later = new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS);
    await createSession(sessionFor('session-1', later));
    await createSession(sessionFor('session-2', later));
    await createSession({
      id: 'session-other',
      accountId: 'someone-else',
      expiresAt: later,
      createdAt: NOW,
    });
    await deleteAccountSessions(CAMILLE.id);
    expect(await findSessionAccount('session-1', NOW)).toBeNull();
    expect(await findSessionAccount('session-2', NOW)).toBeNull();
  });

  it('counts the attempts of a window, then starts again once the window has ended', async () => {
    const floor = new Date(NOW.getTime() - 15 * ONE_MINUTE_MILLISECONDS);
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(2);
    expect(await countSignInAttempt('other@example.fr', NOW, floor)).toBe(1);
    const afterTheWindow = new Date(NOW.getTime() + 15 * ONE_MINUTE_MILLISECONDS);
    expect(await countSignInAttempt('lou@example.fr', afterTheWindow, NOW)).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', afterTheWindow, NOW)).toBe(2);
  });

  it("forgets one email's attempts, and purges only the windows that have ended", async () => {
    const floor = new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS);
    await countSignInAttempt('lou@example.fr', NOW, floor);
    await countSignInAttempt(
      'old@example.fr',
      new Date(NOW.getTime() - 2 * ONE_MINUTE_MILLISECONDS),
      floor,
    );
    await forgetSignInAttempts('lou@example.fr');
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(1);
    await purgeEndedSignInWindows(floor);
    expect(await countSignInAttempt('old@example.fr', NOW, new Date(0))).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', NOW, new Date(0))).toBe(2);
  });
});
