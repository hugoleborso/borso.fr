import { isCopiedAccount } from '@borso/shared/account-handling/copied-credential';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { isLostInsertRace } from '../helpers/persistence/unique-violation.core';
import type { DatabaseExecutor } from '../database/client';
import { selectAccountHandlingRefusal } from './account-handling-error.core';
import { SESSION_LIFETIME_MS } from './account-handling.adapter';
import {
  changeAccountPassword,
  readSessionUserId,
  type Refused,
  signInWithUsername,
  verifyAccountPassword,
} from './account-handling.repository';
import { deleteAttemptBucket, incrementAttemptBucket } from './auth.repository';
import { getAppConfig } from './auth.service';
import {
  deleteAssistantGrantsOfMember,
  deleteCredentialsForMember,
  deleteSessionsOfMember,
  findCredentialByMemberId,
  findCredentialByUsername,
  findPasswordAccountOfUsername,
  insertCredential,
  type NewCredential,
  runInOneCredentialTransaction,
  updateCredentialPassword,
} from './credentials.repository';
import { usernameSchema } from './credentials.schema';
import { hashPassword, isPasswordMatchingHash } from './password-hash.utils';
import {
  bucketKeyFor,
  isRateLimited,
  MEMBER_LOGIN_BUDGET,
  type RateBucket,
  type RateLimitBudget,
  SHARED_PASSWORD_BUDGET,
  windowFloorFor,
} from './rate-limit.utils';

const PASSWORD_SIGN_IN_METHOD = 'password';

// @FollowsBlueprint service-facade-reexport
export { readClientAddress } from '@borso/shared/http/client-address';
export { answerOAuthRequest, decideAssistantConsent } from './account-handling.repository';

export class UnexpectedAccountHandlingRefusal extends Error {
  constructor(code: string) {
    super(`Better Auth refused with ${code}`);
    this.name = 'UnexpectedAccountHandlingRefusal';
  }
}

interface ConsumedAttempt {
  readonly bucketKey: string;
  readonly isLimited: boolean;
}

export async function consumeAttempt(
  budget: RateLimitBudget,
  clientAddress: string,
  now: Date,
): Promise<ConsumedAttempt> {
  const bucketKey = bucketKeyFor(budget, clientAddress);
  const row = await incrementAttemptBucket(bucketKey, now, windowFloorFor(now, budget));
  const bucket: RateBucket = {
    attempts: row.count,
    windowStartedAt: row.windowStartedAt.getTime(),
  };
  return { bucketKey, isLimited: isRateLimited(bucket, budget) };
}

// @FollowsBlueprint repository-owned-transaction
export async function deleteCredentialsOfMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteCredentialsForMember(executor, memberId);
}

export async function readCredentialOfMember(memberId: string) {
  return await findCredentialByMemberId(memberId);
}

export async function readSessionMemberId(headers: Headers): Promise<string | null> {
  return await readSessionUserId(headers);
}

export interface IssuedSession {
  readonly setCookies: readonly string[];
  readonly expiresAt: string;
}

export function issueSessionAnswer(setCookies: readonly string[], now: Date): IssuedSession {
  return { setCookies, expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS).toISOString() };
}

export function expectRefusal(
  refused: Refused,
): NonNullable<ReturnType<typeof selectAccountHandlingRefusal>> {
  const refusal = selectAccountHandlingRefusal(refused.code);
  if (refusal === null) throw new UnexpectedAccountHandlingRefusal(refused.code);
  return refusal;
}

async function recordPasswordSignInFailure(username: string): Promise<void> {
  const account = await findPasswordAccountOfUsername(username);
  addWideEventFields({
    'account.sign_in_failed': PASSWORD_SIGN_IN_METHOD,
    'account.credential_copied': account !== null && isCopiedAccount(account),
  });
}

export type MemberLoginOutcome =
  | { kind: 'ok'; session: IssuedSession; memberId: string }
  | { kind: 'rate-limited' }
  | { kind: 'not-bootstrapped' }
  | { kind: 'invalid-credentials' };

export interface AttemptMemberLoginParams {
  readonly username: string;
  readonly password: string;
  readonly clientAddress: string;
  readonly now: Date;
  readonly headers: Headers;
}

// @FollowsBlueprint service-orchestration
export async function attemptMemberLogin(
  params: AttemptMemberLoginParams,
): Promise<MemberLoginOutcome> {
  const attempt = await consumeAttempt(MEMBER_LOGIN_BUDGET, params.clientAddress, params.now);
  if (attempt.isLimited) return { kind: 'rate-limited' };
  if ((await getAppConfig()) === null) return { kind: 'not-bootstrapped' };
  const signedIn = await signInWithUsername(params);
  const isRefused = signedIn.kind === 'refused';
  if (isRefused) {
    expectRefusal(signedIn);
    await recordPasswordSignInFailure(params.username);
    return { kind: 'invalid-credentials' };
  }
  await deleteAttemptBucket(attempt.bucketKey);
  return {
    kind: 'ok',
    session: issueSessionAnswer(signedIn.setCookies, params.now),
    memberId: signedIn.userId,
  };
}

export type RecoverPasswordOutcome =
  | { kind: 'ok'; session: IssuedSession; memberId: string }
  | { kind: 'rate-limited' }
  | { kind: 'not-bootstrapped' }
  | { kind: 'invalid-recovery' };

export interface RecoverPasswordParams {
  readonly username: string;
  readonly sharedPassword: string;
  readonly newPassword: string;
  readonly clientAddress: string;
  readonly now: Date;
  readonly headers: Headers;
}

async function signInAfterReset(username: string, password: string, headers: Headers) {
  const signedIn = await signInWithUsername({ username, password, headers });
  if (signedIn.kind === 'refused') throw new UnexpectedAccountHandlingRefusal(signedIn.code);
  return signedIn;
}

// @FollowsBlueprint service-orchestration
export async function recoverPassword(
  params: RecoverPasswordParams,
): Promise<RecoverPasswordOutcome> {
  const attempt = await consumeAttempt(SHARED_PASSWORD_BUDGET, params.clientAddress, params.now);
  if (attempt.isLimited) return { kind: 'rate-limited' };
  const config = await getAppConfig();
  if (config === null) return { kind: 'not-bootstrapped' };
  const isSharedPasswordOk = await isPasswordMatchingHash({
    password: params.sharedPassword,
    hash: config.passwordHash,
  });
  if (!isSharedPasswordOk) return { kind: 'invalid-recovery' };
  const credential = await findCredentialByUsername(params.username);
  if (credential === null) return { kind: 'invalid-recovery' };
  const passwordHash = await hashPassword(params.newPassword);
  await runInOneCredentialTransaction(async (executor) => {
    await updateCredentialPassword(executor, credential.memberId, passwordHash, params.now);
    await deleteSessionsOfMember(executor, credential.memberId);
    await deleteAssistantGrantsOfMember(executor, credential.memberId);
  });
  const signedIn = await signInAfterReset(credential.username, params.newPassword, params.headers);
  await deleteAttemptBucket(attempt.bucketKey);
  return {
    kind: 'ok',
    session: issueSessionAnswer(signedIn.setCookies, params.now),
    memberId: credential.memberId,
  };
}

export type CreateCredentialOutcome =
  | { kind: 'ok' }
  | { kind: 'already-enrolled' }
  | { kind: 'username-taken' };

async function hasInsertedCredential(credential: NewCredential): Promise<boolean> {
  try {
    await insertCredential(credential);
    return true;
  } catch (error) {
    if (!isLostInsertRace(error)) throw error;
    return false;
  }
}

export async function createCredentialForMember(params: {
  readonly memberId: string;
  readonly username: string;
  readonly password: string;
  readonly now: Date;
}): Promise<CreateCredentialOutcome> {
  const username = usernameSchema.parse(params.username);
  const existing = await findCredentialByMemberId(params.memberId);
  if (existing !== null) return { kind: 'already-enrolled' };
  const takenByAnother = await findCredentialByUsername(username);
  if (takenByAnother !== null) return { kind: 'username-taken' };
  const isInserted = await hasInsertedCredential({
    memberId: params.memberId,
    username,
    passwordHash: await hashPassword(params.password),
    createdAt: params.now,
  });
  if (isInserted) return { kind: 'ok' };
  const enrolledMeanwhile = await findCredentialByMemberId(params.memberId);
  return { kind: enrolledMeanwhile === null ? 'username-taken' : 'already-enrolled' };
}

export type PasswordChangeOutcome =
  | { kind: 'ok'; session: IssuedSession }
  | { kind: 'invalid-password' }
  | { kind: 'unknown-member' };

function selectPasswordChangeRefusal(refused: Refused): PasswordChangeOutcome {
  const refusal = expectRefusal(refused);
  return { kind: refusal === 'unknown-member' ? 'unknown-member' : 'invalid-password' };
}

export async function changePassword(params: {
  readonly memberId: string;
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly now: Date;
  readonly headers: Headers;
}): Promise<PasswordChangeOutcome> {
  const verified = await verifyAccountPassword({
    password: params.currentPassword,
    headers: params.headers,
  });
  if (verified.kind === 'refused') return selectPasswordChangeRefusal(verified);
  await runInOneCredentialTransaction(async (executor) => {
    await deleteAssistantGrantsOfMember(executor, params.memberId);
  });
  const changed = await changeAccountPassword(params);
  if (changed.kind === 'refused') return selectPasswordChangeRefusal(changed);
  return { kind: 'ok', session: issueSessionAnswer(changed.setCookies, params.now) };
}
