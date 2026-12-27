import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import type { DatabaseExecutor } from '../database/client';
import { listOrganiserEmails } from '../edition/edition-settings.service';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { isCopiedAccount } from '@borso/shared/account-handling/copied-credential';
import {
  closeSession,
  type OpenedSession,
  openGoogleSession,
  openSessionWithoutCredential,
  readSessionAccountId,
} from './account-handling.adapter';
import {
  type AuthDenialReason,
  chooseGoogleAccountId,
  accountReleasingTheEmail,
  isOrganiser,
  normaliseEmail,
  parseEmailList,
  signInMethodOf,
} from './auth.core';
import {
  isTestSignInEnabled,
  readGoogleClientId,
  readOrganiserBootstrapEmails,
} from './auth.environment';
import {
  type AccountIdentity,
  type AccountProfile,
  type AccountSignInRow,
  type AccountWithProfile,
  deleteAccountSessions,
  deleteSignInUser,
  didInsertSignInUser,
  didRefreshSignInUser,
  findAccountProfileForUpdate,
  updateAccountProfile,
  findAccountWithProfile,
  findEmailHolder,
  findGoogleSubjectOwner,
  findSessionExpiry,
  type GoogleSignInOwner,
  insertGoogleSignIn,
  listAccountSignInRows,
  purgeExpiredSessions,
  runInOneTransaction,
  upsertAccountIdentity,
} from './auth.repository';
import type { SignInMethod } from './auth.schema';
import { deletePasswordCredential, forgetSignInAttempts } from './password-account.repository';
import { type GoogleIdentityVerifier, verifyGoogleIdToken } from './google-identity.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export type { AccountIdentity, AccountWithProfile } from './auth.repository';

// @FollowsBlueprint service-facade-reexport
export { httpStatusForAuthDenial } from './auth.core';

// @FollowsBlueprint named-domain-error
export class AuthDeniedError extends Error {
  override readonly name = 'AuthDeniedError';
  constructor(public readonly reason: AuthDenialReason) {
    super(`auth denied: ${reason}`);
  }
}

const AUTH_TAG = 'auth';
const SIGN_IN_DENIED = 'GoogleSignInDenied';

function denySignIn(reason: AuthDenialReason): AuthDeniedError {
  addWideEventFields({ 'auth.denial': reason });
  reportTaggedFailure({ name: SIGN_IN_DENIED, tags: { [AUTH_TAG]: reason } });
  return new AuthDeniedError(reason);
}

export interface AccountSummary extends AccountIdentity {
  readonly signInMethod: SignInMethod | null;
}

export interface SignedInAccount extends AccountIdentity {
  readonly isOrganiser: boolean;
}

export interface SignInResult {
  readonly sessionToken: string;
  readonly setCookieHeaders: readonly string[];
  readonly expiresAt: Date;
  readonly account: SignedInAccount;
}

function summariseAccount(row: AccountSignInRow): AccountSummary {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    signInMethod: signInMethodOf(row.hasGoogleSignIn, row.hasPasswordSignIn),
  };
}

export async function listAccountSummaries(
  accountIds: readonly string[],
  executor?: DatabaseExecutor,
): Promise<readonly AccountSummary[]> {
  const rows = await listAccountSignInRows(accountIds, executor);
  return rows.map(summariseAccount);
}

async function describeAccount(account: AccountSummary): Promise<SignedInAccount> {
  const organiserEmails = await listOrganiserEmails();
  const bootstrapEmails = parseEmailList(readOrganiserBootstrapEmails());
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    isOrganiser: isOrganiser(account.email, account.signInMethod, organiserEmails, bootstrapEmails),
  };
}

export async function completeSignIn(
  session: OpenedSession,
  account: AccountSummary,
  now: Date,
): Promise<SignInResult> {
  await purgeExpiredSessions(now);
  const expiresAt = await findSessionExpiry(session.token);
  if (expiresAt === null) throw new Error('the session just opened was not found');
  addWideEventFields({ 'auth.is_signed_in': true });
  return {
    sessionToken: session.token,
    setCookieHeaders: session.setCookieHeaders,
    expiresAt,
    account: await describeAccount(account),
  };
}

export interface GoogleIdentity {
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

async function takeOverPasswordAccount(
  executor: DatabaseExecutor,
  emailHolderId: string | null,
  normalisedEmail: string,
): Promise<string | null> {
  if (emailHolderId === null) return null;
  const takenAccountId = await deletePasswordCredential(executor, emailHolderId);
  if (takenAccountId === null) return null;
  await deleteAccountSessions(takenAccountId, executor);
  await forgetSignInAttempts(normalisedEmail, executor);
  addWideEventFields({ 'auth.is_password_account_taken_over': true });
  return takenAccountId;
}

async function releaseEmailFromOtherAccount(
  executor: DatabaseExecutor,
  emailHolderId: string | null,
  accountId: string,
): Promise<void> {
  const releasingAccountId = accountReleasingTheEmail(emailHolderId, accountId);
  if (releasingAccountId === null) return;
  await deleteAccountSessions(releasingAccountId, executor);
  await deletePasswordCredential(executor, releasingAccountId);
  await deleteSignInUser(executor, releasingAccountId);
  addWideEventFields({ 'auth.is_email_released': true });
}

interface EnsuredGoogleAccount {
  readonly account: AccountSummary;
  readonly owner: GoogleSignInOwner | null;
}

async function ensureGoogleAccountOnce(
  identity: GoogleIdentity,
  now: Date,
): Promise<EnsuredGoogleAccount | null> {
  return runInOneTransaction(async (executor) => {
    const normalisedEmail = normaliseEmail(identity.email);
    const owner = await findGoogleSubjectOwner(identity.subject, executor);
    const emailHolderId = await findEmailHolder(normalisedEmail, executor);
    const takenOverAccountId = await takeOverPasswordAccount(
      executor,
      emailHolderId,
      normalisedEmail,
    );
    const accountId = chooseGoogleAccountId({
      subjectOwnerId: owner?.accountId ?? null,
      takenOverAccountId,
      googleSubject: identity.subject,
    });
    await releaseEmailFromOtherAccount(executor, emailHolderId, accountId);
    const user = { id: accountId, normalisedEmail, displayName: identity.displayName };
    const isRefreshed = await didRefreshSignInUser(executor, user, now);
    const isWritten = isRefreshed || (await didInsertSignInUser(executor, user, now));
    if (!isWritten) return null;
    const account = { id: accountId, email: identity.email, displayName: identity.displayName };
    await upsertAccountIdentity(executor, account, now);
    if (owner === null) {
      await insertGoogleSignIn(executor, { accountId, googleSubject: identity.subject }, now);
    }
    return { account: { ...account, signInMethod: 'google' }, owner };
  });
}

async function ensureGoogleAccount(
  identity: GoogleIdentity,
  now: Date,
): Promise<EnsuredGoogleAccount> {
  const ensured =
    (await ensureGoogleAccountOnce(identity, now)) ??
    (await ensureGoogleAccountOnce(identity, now));
  if (ensured === null) throw new Error('another sign-in kept taking the email of this account');
  return ensured;
}

function refuseGoogleSession(
  reason: AuthDenialReason,
  owner: GoogleSignInOwner | null,
): AuthDeniedError {
  addWideEventFields({
    'account.sign_in_failed': 'google',
    'account.credential_copied': isCopiedAccount({ id: owner?.signInId ?? '' }),
  });
  return denySignIn(reason);
}

// @FollowsBlueprint service-orchestration
export async function signInWithGoogle(
  idToken: string,
  now: Date,
  verifyIdentity: GoogleIdentityVerifier = verifyGoogleIdToken,
): Promise<SignInResult> {
  const clientId = readGoogleClientId();
  if (clientId === undefined) throw denySignIn('misconfigured');
  const identity = await verifyIdentity(idToken, clientId);
  if (identity === null) throw denySignIn('invalid-token');
  if (!identity.emailVerified) throw denySignIn('email-unverified');
  const ensured = await ensureGoogleAccount(
    { subject: identity.subject, email: identity.email, displayName: identity.displayName },
    now,
  );
  const opening = await openGoogleSession(idToken);
  if (opening.outcome === 'refused') throw refuseGoogleSession(opening.reason, ensured.owner);
  return completeSignIn(opening.session, ensured.account, now);
}

export async function signInWithoutGoogle(
  identity: GoogleIdentity,
  now: Date,
): Promise<SignInResult> {
  const ensured = await ensureGoogleAccount(identity, now);
  const session = await openSessionWithoutCredential(ensured.account.id);
  return completeSignIn(session, ensured.account, now);
}

export async function findSignedInAccount(cookieHeader: string): Promise<SignedInAccount | null> {
  const accountId = await readSessionAccountId(cookieHeader);
  if (accountId === null) return null;
  const [account] = await listAccountSummaries([accountId]);
  if (account === undefined) return null;
  return describeAccount(account);
}

export async function signOut(cookieHeader: string): Promise<void> {
  await closeSession(cookieHeader);
}

export interface SignInConfiguration {
  readonly googleClientId: string | null;
  readonly testSignIn: boolean;
}

export function readSignInConfiguration(): SignInConfiguration {
  return { googleClientId: readGoogleClientId() ?? null, testSignIn: isTestSignInEnabled() };
}

// @FollowsBlueprint named-domain-error
export class AccountNotFoundError extends Error {
  override readonly name = 'AccountNotFoundError';
}

export async function getAccountWithProfile(accountId: string): Promise<AccountWithProfile> {
  const account = await findAccountWithProfile(accountId);
  if (account === null) throw new AccountNotFoundError(`account "${accountId}" not found`);
  return account;
}

export interface AccountProfileChange extends Partial<AccountProfile> {
  readonly seen?: SeenValues | undefined;
}

// @FollowsBlueprint service-orchestration
export async function replaceAccountProfile(
  accountId: string,
  { seen, ...change }: AccountProfileChange,
  now: Date,
): Promise<AccountWithProfile> {
  await runInOneTransaction(async (executor) => {
    const stored = await findAccountProfileForUpdate(executor, accountId);
    if (stored === null) throw new AccountNotFoundError(`account "${accountId}" not found`);
    refuseUnseenChange(seen, change, stored);
    await updateAccountProfile(executor, accountId, change, now);
  });
  return getAccountWithProfile(accountId);
}

export async function collectAccountsById(
  accountIds: readonly string[],
): Promise<ReadonlyMap<string, AccountSummary>> {
  const accounts = await listAccountSummaries([...new Set(accountIds)]);
  return new Map(accounts.map((account) => [account.id, account]));
}
