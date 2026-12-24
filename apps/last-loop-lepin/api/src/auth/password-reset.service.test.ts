import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AccountEmailMessage,
  AccountEmailOutcome,
} from '@borso/shared/account-handling/account-email';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
} from '@borso/shared/account-handling/recorded-account-email';
import {
  openConnectionsForConcurrentRequests,
  readCookiePair,
  runSecondWhileFirstWaitsOnHold,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import { AuthDeniedError, findSignedInAccount, signInWithoutGoogle } from './auth.service';
import { findPasswordCredential } from './password-account.repository';
import { resetPassword, signInWithPassword, signUpWithPassword } from './password-account.service';
import { chooseNewPassword, requestPasswordReset } from './password-reset.service';

const failures = vi.hoisted(() => ({ reportTaggedFailure: vi.fn() }));
vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportTaggedFailure: failures.reportTaggedFailure,
}));

const ses = vi.hoisted(() => ({
  nameSender: vi.fn<(sender: string) => void>(),
  deliver: vi.fn<(message: AccountEmailMessage) => Promise<AccountEmailOutcome>>(),
}));
vi.mock('@borso/shared/account-handling/ses-account-email', () => ({
  deliverThroughSes: (sender: string) => {
    ses.nameSender(sender);
    return ses.deliver;
  },
}));

const LOU = { email: 'lou@example.fr', password: 'loop after loop', displayName: 'Lou' };
const LOU_GOOGLE = { subject: '108000000000000000001', email: LOU.email, displayName: 'Lou' };
const NEW_PASSWORD = 'one more loop';
const MAXIMUM_REQUESTS = 5;
const MAXIMUM_SIGN_INS = 5;
const ONE_MINUTE_MILLISECONDS = 60_000;
const ONE_HOUR_MILLISECONDS = 60 * ONE_MINUTE_MILLISECONDS;
const LINK_PATTERN = /https?:\/\/\S+/;

function readLastLink(): URL {
  const text = listRecordedAccountEmails().at(-1)?.text ?? '';
  return new URL(LINK_PATTERN.exec(text)?.[0] ?? 'the last e-mail holds no link');
}

function readLastToken(): string {
  return readLastLink().searchParams.get('reset') ?? '';
}

async function askForLink(now = new Date()): Promise<string> {
  await requestPasswordReset({ email: LOU.email }, now);
  return readLastToken();
}

async function readDenial(work: Promise<unknown>): Promise<string | null> {
  try {
    await work;
    return null;
  } catch (error) {
    if (error instanceof AuthDeniedError) return error.reason;
    throw error;
  }
}

async function signIn(password: string) {
  return await signInWithPassword({ email: LOU.email, password }, new Date());
}

async function runCapturingWideEvent(work: () => Promise<void>): Promise<string> {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  try {
    await runInWideEvent({}, work);
    return write.mock.calls.map(([line]) => String(line)).join('');
  } finally {
    write.mockRestore();
  }
}

const ENVIRONMENT_NAMES = ['ALLOWED_ORIGIN', 'ACCOUNT_EMAIL_ADDRESS'];
const originalEnvironment = new Map(ENVIRONMENT_NAMES.map((name) => [name, process.env[name]]));

// @FollowsBlueprint test-repository-integration
describe('password-reset.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    forgetRecordedAccountEmails();
    failures.reportTaggedFailure.mockClear();
    process.env.ALLOWED_ORIGIN = 'https://last-loop-lepin-pr-7.preview.borso.fr';
    delete process.env.ACCOUNT_EMAIL_ADDRESS;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const [name, value] of originalEnvironment) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('records whether the address is known and that a password changed, and never whose', async () => {
    const signedUp = await signUpWithPassword(LOU, new Date());
    const known = await runCapturingWideEvent(async () => {
      await askForLink();
    });
    const unknown = await runCapturingWideEvent(async () => {
      await requestPasswordReset({ email: 'nobody@example.fr' }, new Date());
    });
    const token = readLastToken();
    const chosen = await runCapturingWideEvent(async () => {
      await chooseNewPassword({ token, password: NEW_PASSWORD }, new Date());
    });

    expect(JSON.parse(known)).toMatchObject({ 'auth.password_reset_known': true });
    expect(JSON.parse(unknown)).toMatchObject({ 'auth.password_reset_known': false });
    expect(JSON.parse(chosen)).toMatchObject({ 'auth.is_password_reset': true });
    for (const secret of [signedUp.account.id, LOU.email, 'nobody@example.fr', token]) {
      expect(known + unknown + chosen).not.toContain(secret);
    }
  });

  it('sends one e-mail to a password account, whatever the case typed, linking to the stage that sent it', async () => {
    await signUpWithPassword(LOU, new Date());
    await requestPasswordReset({ email: 'LOU@Example.FR' }, new Date());
    expect(listRecordedAccountEmails()).toHaveLength(1);
    expect(listRecordedAccountEmails()[0]?.to).toBe(LOU.email);
    const link = readLastLink();
    expect(link.origin).toBe('https://last-loop-lepin-pr-7.preview.borso.fr');
    expect(link.pathname).toBe('/compte');
    expect(link.searchParams.get('reset')).not.toBe('');
  });

  it('sends nothing at a sign-up, nor at a Google sign-in', async () => {
    await signUpWithPassword(LOU, new Date());
    await signInWithoutGoogle({ ...LOU_GOOGLE, email: 'camille@example.fr' }, new Date());
    expect(listRecordedAccountEmails()).toEqual([]);
  });

  it('sends nothing for an unknown address, and refuses nothing', async () => {
    expect(
      await readDenial(requestPasswordReset({ email: 'ghost@example.fr' }, new Date())),
    ).toBeNull();
    expect(listRecordedAccountEmails()).toEqual([]);
  });

  it('sends nothing to a Google account and says it signs in with Google', async () => {
    await signInWithoutGoogle(LOU_GOOGLE, new Date());
    expect(await readDenial(requestPasswordReset({ email: LOU.email }, new Date()))).toBe(
      'email-uses-google',
    );
    expect(listRecordedAccountEmails()).toEqual([]);
  });

  it.each([
    ['with an account', LOU.email],
    ['without an account', 'ghost@example.fr'],
  ])(
    'refuses the sixth request within 60 minutes for an address %s, then takes it again',
    async (_case, email) => {
      await signUpWithPassword(LOU, new Date());
      const firstAt = new Date();
      for (let request = 0; request < MAXIMUM_REQUESTS; request += 1) {
        await requestPasswordReset({ email }, firstAt);
      }
      const justInside = new Date(firstAt.getTime() + ONE_HOUR_MILLISECONDS - 1);
      expect(await readDenial(requestPasswordReset({ email }, justInside))).toBe(
        'too-many-attempts',
      );
      const windowOver = new Date(firstAt.getTime() + ONE_HOUR_MILLISECONDS);
      expect(await readDenial(requestPasswordReset({ email }, windowOver))).toBeNull();
    },
  );

  it('lets at most 5 of 6 requests for one email sent at once leave', async () => {
    await signUpWithPassword(LOU, new Date());
    const requestCount = MAXIMUM_REQUESTS + 1;
    await openConnectionsForConcurrentRequests();
    const denials = await runWithWritesToTableHeld(
      'password_reset_requests',
      requestCount,
      async () =>
        await Promise.all(
          Array.from(
            { length: requestCount },
            async () => await readDenial(requestPasswordReset({ email: LOU.email }, new Date())),
          ),
        ),
    );
    expect(denials.filter((denial) => denial === null)).toHaveLength(MAXIMUM_REQUESTS);
    expect(denials.filter((denial) => denial === 'too-many-attempts')).toHaveLength(1);
    expect(listRecordedAccountEmails()).toHaveLength(MAXIMUM_REQUESTS);
  });

  it('counts requests apart from sign-ins, so neither blocks nor clears the other', async () => {
    await signUpWithPassword(LOU, new Date());
    for (let request = 0; request < MAXIMUM_REQUESTS; request += 1) await askForLink();
    expect(await readDenial(askForLink())).toBe('too-many-attempts');
    expect(await readDenial(signIn(LOU.password))).toBeNull();
    expect(await readDenial(askForLink())).toBe('too-many-attempts');
  });

  it('stores the new password and ends every session of the account', async () => {
    const signedUp = await signUpWithPassword(LOU, new Date());
    await chooseNewPassword({ token: await askForLink(), password: NEW_PASSWORD }, new Date());
    expect(await findSignedInAccount(readCookiePair(signedUp.setCookieHeaders))).toBeNull();
    expect(await readDenial(signIn(LOU.password))).toBe('invalid-credentials');
    expect((await signIn(NEW_PASSWORD)).account.id).toBe(signedUp.account.id);
  });

  it('leaves the password and the sessions of every other account alone', async () => {
    const sam = { ...LOU, email: 'sam@example.fr' };
    const samSignUp = await signUpWithPassword(sam, new Date());
    await signUpWithPassword(LOU, new Date());
    const samHash = (await findPasswordCredential(sam.email))?.passwordHash;
    await chooseNewPassword({ token: await askForLink(), password: NEW_PASSWORD }, new Date());
    expect((await findPasswordCredential(sam.email))?.passwordHash).toBe(samHash);
    expect(await findSignedInAccount(readCookiePair(samSignUp.setCookieHeaders))).not.toBeNull();
  });

  it('clears the failed sign-in attempts, so the new password works at once', async () => {
    await signUpWithPassword(LOU, new Date());
    for (let attempt = 0; attempt <= MAXIMUM_SIGN_INS; attempt += 1) {
      await readDenial(signIn('wrong password'));
    }
    expect(await readDenial(signIn(LOU.password))).toBe('too-many-attempts');
    await chooseNewPassword({ token: await askForLink(), password: NEW_PASSWORD }, new Date());
    expect(await readDenial(signIn(NEW_PASSWORD))).toBeNull();
  });

  it("lifts the step an organiser's reset left, so no second password is asked", async () => {
    await signUpWithPassword(LOU, new Date());
    await resetPassword({ email: LOU.email, temporaryPassword: 'temporary-123' });
    await chooseNewPassword({ token: await askForLink(), password: NEW_PASSWORD }, new Date());
    expect(await readDenial(signIn(NEW_PASSWORD))).toBeNull();
  });

  it('refuses a link already used, and keeps the password it set', async () => {
    await signUpWithPassword(LOU, new Date());
    const token = await askForLink();
    await chooseNewPassword({ token, password: NEW_PASSWORD }, new Date());
    expect(
      await readDenial(chooseNewPassword({ token, password: 'a third password' }, new Date())),
    ).toBe('reset-link-expired');
    expect(await readDenial(signIn(NEW_PASSWORD))).toBeNull();
  });

  it('refuses an unknown link', async () => {
    expect(
      await readDenial(chooseNewPassword({ token: 'unknown', password: NEW_PASSWORD }, new Date())),
    ).toBe('reset-link-expired');
  });

  it('takes a link for one hour, then refuses it and keeps the old password', async () => {
    await signUpWithPassword(LOU, new Date());
    const token = await askForLink();
    const overAnHour = new Date(Date.now() + ONE_HOUR_MILLISECONDS);
    expect(await readDenial(chooseNewPassword({ token, password: NEW_PASSWORD }, overAnHour))).toBe(
      'reset-link-expired',
    );
    expect(await readDenial(signIn(LOU.password))).toBeNull();
    const underAnHour = new Date(Date.now() + ONE_HOUR_MILLISECONDS - ONE_MINUTE_MILLISECONDS);
    expect(
      await readDenial(chooseNewPassword({ token, password: NEW_PASSWORD }, underAnHour)),
    ).toBeNull();
  });

  it('changes the password once out of two resets sent at once with one link', async () => {
    await signUpWithPassword(LOU, new Date());
    const token = await askForLink();
    const passwords = ['first new password', 'second new password'];
    await openConnectionsForConcurrentRequests();
    const denials = await runWithWritesToTableHeld(
      'auth_verification',
      passwords.length,
      async () =>
        await Promise.all(
          passwords.map(
            async (password) =>
              await readDenial(chooseNewPassword({ token, password }, new Date())),
          ),
        ),
    );
    expect(new Set(denials)).toEqual(new Set([null, 'reset-link-expired']));
    const signIns = await Promise.all(
      passwords.map(async (password) => await readDenial(signIn(password))),
    );
    expect(signIns).toEqual(
      denials.map((denial) => (denial === null ? null : 'invalid-credentials')),
    );
  });

  it('cancels the other unused links of the account, and no link of another account', async () => {
    const sam = { ...LOU, email: 'sam@example.fr' };
    await signUpWithPassword(sam, new Date());
    await requestPasswordReset({ email: sam.email }, new Date());
    const samToken = readLastToken();
    await signUpWithPassword(LOU, new Date());
    const olderToken = await askForLink();
    const newerToken = await askForLink();
    await chooseNewPassword({ token: newerToken, password: NEW_PASSWORD }, new Date());
    expect(
      await readDenial(
        chooseNewPassword({ token: olderToken, password: 'a third password' }, new Date()),
      ),
    ).toBe('reset-link-expired');
    expect(await readDenial(signIn(NEW_PASSWORD))).toBeNull();
    expect(
      await readDenial(chooseNewPassword({ token: samToken, password: NEW_PASSWORD }, new Date())),
    ).toBeNull();
  });

  it('keeps the unused links of an account when another link is refused', async () => {
    await signUpWithPassword(LOU, new Date());
    const spentToken = await askForLink();
    await chooseNewPassword({ token: spentToken, password: NEW_PASSWORD }, new Date());
    const freshToken = await askForLink();
    await readDenial(chooseNewPassword({ token: spentToken, password: NEW_PASSWORD }, new Date()));
    expect(
      await readDenial(
        chooseNewPassword({ token: freshToken, password: 'a third password' }, new Date()),
      ),
    ).toBeNull();
  });

  it('changes the password once out of two resets sent at once with two links of one account', async () => {
    await signUpWithPassword(LOU, new Date());
    const choices = [
      { token: await askForLink(), password: 'first new password' },
      { token: await askForLink(), password: 'second new password' },
    ];
    await openConnectionsForConcurrentRequests();
    const denials = await runWithWritesToTableHeld(
      'auth_verification',
      choices.length,
      async () =>
        await Promise.all(
          choices.map(async (choice) => await readDenial(chooseNewPassword(choice, new Date()))),
        ),
    );
    expect(new Set(denials)).toEqual(new Set([null, 'reset-link-expired']));
    const signIns = await Promise.all(
      choices.map(async ({ password }) => await readDenial(signIn(password))),
    );
    expect(signIns).toEqual(
      denials.map((denial) => (denial === null ? null : 'invalid-credentials')),
    );
  });

  it('refuses the link once a Google sign-in took the account over, and gives it no password', async () => {
    await signUpWithPassword(LOU, new Date());
    const token = await askForLink();
    await signInWithoutGoogle(LOU_GOOGLE, new Date());
    expect(await readDenial(chooseNewPassword({ token, password: NEW_PASSWORD }, new Date()))).toBe(
      'reset-link-expired',
    );
    expect(await findPasswordCredential(LOU.email)).toBeNull();
  });

  it('gives no password to an account a Google sign-in is taking over at the same moment', async () => {
    const signedUp = await signUpWithPassword(LOU, new Date());
    const token = await askForLink();
    await openConnectionsForConcurrentRequests();
    const [takeover, denial] = await runSecondWhileFirstWaitsOnHold(
      async (transaction) => await transaction.execute('SELECT 1 FROM auth_account FOR UPDATE'),
      async () => await signInWithoutGoogle(LOU_GOOGLE, new Date()),
      async () =>
        await readDenial(chooseNewPassword({ token, password: NEW_PASSWORD }, new Date())),
    );
    expect(denial).toBe('reset-link-expired');
    expect(takeover.account.id).toBe(signedUp.account.id);
    expect(await findPasswordCredential(LOU.email)).toBeNull();
    expect(await findSignedInAccount(readCookiePair(takeover.setCookieHeaders))).not.toBeNull();
  });

  it('sends from the race address through SES, and records the message id alone', async () => {
    process.env.ACCOUNT_EMAIL_ADDRESS = 'compte@last-loop-lepin.borso.fr';
    await signUpWithPassword(LOU, new Date());
    ses.deliver.mockResolvedValueOnce({ outcome: 'sent', messageId: 'm-1' });
    const event = await runCapturingWideEvent(async () => {
      await requestPasswordReset({ email: LOU.email }, new Date());
    });
    expect(ses.nameSender).toHaveBeenLastCalledWith(
      'Last Loop Lépin <compte@last-loop-lepin.borso.fr>',
    );
    expect(ses.deliver.mock.lastCall?.[0].to).toBe(LOU.email);
    expect(JSON.parse(event)).toMatchObject({ 'account.email_message_id': 'm-1' });
    expect(failures.reportTaggedFailure).not.toHaveBeenCalled();
    expect(listRecordedAccountEmails()).toEqual([]);
  });

  it('answers the same when SES refuses, and reports the refusal with no address and no token', async () => {
    process.env.ACCOUNT_EMAIL_ADDRESS = 'compte@last-loop-lepin.borso.fr';
    await signUpWithPassword(LOU, new Date());
    ses.deliver.mockResolvedValueOnce({ outcome: 'refused', reason: 'MessageRejected' });
    const event = await runCapturingWideEvent(async () => {
      expect(await readDenial(requestPasswordReset({ email: LOU.email }, new Date()))).toBeNull();
    });
    const token = /reset=(\w+)/.exec(ses.deliver.mock.lastCall?.[0].text ?? '')?.[1];
    expect(token).toBeDefined();
    expect(JSON.parse(event)).toMatchObject({ 'account.email_refused': 'MessageRejected' });
    expect(event).not.toContain(LOU.email);
    expect(event).not.toContain(token);
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [
        {
          name: 'AccountEmailRefused',
          tags: { account_email: 'password-reset', refusal: 'MessageRejected' },
        },
      ],
    ]);
  });
});
