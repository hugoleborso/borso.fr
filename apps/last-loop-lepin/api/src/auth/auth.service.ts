import { randomBytes } from 'node:crypto';
import { listOrganiserEmails } from '../edition/edition-settings.service';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { type AuthDenialReason, isOrganiser, parseEmailList, sessionExpiryFrom } from './auth.core';
import {
  isTestSignInEnabled,
  readGoogleClientId,
  readOrganiserBootstrapEmails,
} from './auth.environment';
import {
  type AccountIdentity,
  type AccountProfile,
  type AccountWithProfile,
  createSession,
  deleteSession,
  didUpdateAccountProfile,
  findAccountWithProfile,
  findSessionAccount,
  listAccountIdentities,
  purgeExpiredSessions,
  upsertAccountIdentity,
} from './auth.repository';
import { type GoogleIdentityVerifier, verifyGoogleIdToken } from './google-identity.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export type { AccountIdentity, AccountProfile, AccountWithProfile } from './auth.repository';

// @FollowsBlueprint service-facade-reexport
export { httpStatusForAuthDenial } from './auth.core';

const SESSION_ID_BYTES = 32;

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

export interface SignedInAccount extends AccountIdentity {
  readonly isOrganiser: boolean;
}

export interface SignInResult {
  readonly sessionId: string;
  readonly expiresAt: Date;
  readonly account: SignedInAccount;
}

async function describeAccount(identity: AccountIdentity): Promise<SignedInAccount> {
  const organiserEmails = await listOrganiserEmails();
  const bootstrapEmails = parseEmailList(readOrganiserBootstrapEmails());
  return {
    ...identity,
    isOrganiser: isOrganiser(identity.email, organiserEmails, bootstrapEmails),
  };
}

async function openSession(identity: AccountIdentity, now: Date): Promise<SignInResult> {
  await upsertAccountIdentity(identity, now);
  await purgeExpiredSessions(now);
  const sessionId = randomBytes(SESSION_ID_BYTES).toString('hex');
  const expiresAt = sessionExpiryFrom(now);
  await createSession({ id: sessionId, accountId: identity.id, expiresAt, createdAt: now });
  addWideEventFields({ 'account.id': identity.id });
  return { sessionId, expiresAt, account: await describeAccount(identity) };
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
  return openSession(
    { id: identity.subject, email: identity.email, displayName: identity.displayName },
    now,
  );
}

export interface TestSignInInput {
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

export async function signInWithoutGoogle(
  input: TestSignInInput,
  now: Date,
): Promise<SignInResult> {
  return openSession(
    { id: input.subject, email: input.email, displayName: input.displayName },
    now,
  );
}

export async function findSignedInAccount(
  sessionId: string,
  now: Date,
): Promise<SignedInAccount | null> {
  const identity = await findSessionAccount(sessionId, now);
  if (identity === null) return null;
  return describeAccount(identity);
}

export async function signOut(sessionId: string): Promise<void> {
  await deleteSession(sessionId);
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

// @FollowsBlueprint service-orchestration
export async function replaceAccountProfile(
  accountId: string,
  profile: AccountProfile,
  now: Date,
): Promise<AccountWithProfile> {
  if (!(await didUpdateAccountProfile(accountId, profile, now))) {
    throw new AccountNotFoundError(`account "${accountId}" not found`);
  }
  return getAccountWithProfile(accountId);
}

export async function collectAccountsById(
  accountIds: readonly string[],
): Promise<ReadonlyMap<string, AccountIdentity>> {
  const accounts = await listAccountIdentities([...new Set(accountIds)]);
  return new Map(accounts.map((account) => [account.id, account]));
}
