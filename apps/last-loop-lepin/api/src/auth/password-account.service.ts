import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { isCopiedAccount } from '@borso/shared/account-handling/copied-credential';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { type OpenedSession, openPasswordSession } from './account-handling.adapter';
import {
  type AuthDenialReason,
  isOverBudget,
  normaliseEmail,
  PASSWORD_SIGN_IN_BUDGET,
  windowFloorFor,
} from './auth.core';
import {
  deleteAccountSessions,
  deleteSessionOfToken,
  didInsertSignInUser,
  insertAccountIdentity,
  isEmailHeldByGoogleAccount,
  runInOneTransaction,
} from './auth.repository';
import {
  countSignInAttempt,
  findPasswordCredential,
  forgetSignInAttempts,
  insertPasswordSignIn,
  type PasswordCredential,
  purgeEndedSignInWindows,
  replacePassword,
  replaceVerifiedPassword,
} from './password-account.repository';
import type {
  passwordResetInputSchema,
  passwordSignInInputSchema,
  passwordSignUpInputSchema,
} from './auth.schema';
import {
  type AccountSummary,
  AuthDeniedError,
  completeSignIn,
  listAccountSummaries,
  type SignInResult,
} from './auth.service';
import { hashWithFreshSalt } from './password-hash.utils';

export function denyPasswordSignIn(reason: AuthDenialReason): AuthDeniedError {
  addWideEventFields({ 'auth.denial': reason });
  return new AuthDeniedError(reason);
}

async function readEmailHolderReason(normalisedEmail: string): Promise<AuthDenialReason> {
  const isGoogle = await isEmailHeldByGoogleAccount(normalisedEmail);
  return isGoogle ? 'email-uses-google' : 'email-uses-password';
}

async function readPasswordSession(
  normalisedEmail: string,
  password: string,
  credential: PasswordCredential,
): Promise<OpenedSession> {
  const opening = await openPasswordSession(normalisedEmail, password);
  if (opening.outcome === 'opened') return opening.session;
  addWideEventFields({
    'account.sign_in_failed': 'password',
    'account.credential_copied': isCopiedAccount({ id: credential.signInId }),
  });
  throw denyPasswordSignIn(opening.reason);
}

async function readSignedInSummary(accountId: string): Promise<AccountSummary> {
  const [account] = await listAccountSummaries([accountId]);
  if (account === undefined) throw denyPasswordSignIn('invalid-credentials');
  return account;
}

export type PasswordSignUpInput = z.infer<typeof passwordSignUpInputSchema>;

// @FollowsBlueprint service-orchestration
export async function signUpWithPassword(
  input: PasswordSignUpInput,
  now: Date,
): Promise<SignInResult> {
  const email = normaliseEmail(input.email);
  if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');
  const identity = { id: randomUUID(), email, displayName: input.displayName.trim() };
  const passwordHash = await hashWithFreshSalt(input.password);
  const isCreated = await runInOneTransaction(async (executor) => {
    const user = { id: identity.id, normalisedEmail: email, displayName: identity.displayName };
    if (!(await didInsertSignInUser(executor, user, now))) return false;
    await insertPasswordSignIn(executor, { accountId: identity.id, passwordHash }, now);
    await insertAccountIdentity(executor, identity, now);
    return true;
  });
  if (!isCreated) throw denyPasswordSignIn(await readEmailHolderReason(email));
  const session = await openPasswordSession(email, input.password);
  if (session.outcome === 'refused') throw denyPasswordSignIn(session.reason);
  return completeSignIn(session.session, { ...identity, signInMethod: 'password' }, now);
}

export type PasswordSignInInput = z.infer<typeof passwordSignInInputSchema>;

async function consumeSignInAttempt(email: string, now: Date): Promise<void> {
  const windowFloor = windowFloorFor(now, PASSWORD_SIGN_IN_BUDGET);
  await purgeEndedSignInWindows(windowFloor);
  const attempts = await countSignInAttempt(email, now, windowFloor);
  addWideEventFields({ 'auth.attempts': attempts });
  if (isOverBudget(attempts, PASSWORD_SIGN_IN_BUDGET)) {
    throw denyPasswordSignIn('too-many-attempts');
  }
}

async function readCredential(email: string): Promise<PasswordCredential> {
  const credential = await findPasswordCredential(email);
  if (credential !== null) return credential;
  if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');
  throw denyPasswordSignIn('invalid-credentials');
}

async function settleChosenPassword(
  email: string,
  credential: PasswordCredential,
  newPassword: string | undefined,
): Promise<void> {
  if (!credential.mustChoosePassword) return;
  if (newPassword === undefined) throw denyPasswordSignIn('password-change-required');
  const accountId = await runInOneTransaction(
    async (executor) =>
      await replaceVerifiedPassword(executor, {
        email,
        passwordHash: await hashWithFreshSalt(newPassword),
        mustChoosePassword: false,
        verifiedPasswordHash: credential.passwordHash,
      }),
  );
  if (accountId === null) throw denyPasswordSignIn('invalid-credentials');
}

// @FollowsBlueprint service-orchestration
export async function signInWithPassword(
  input: PasswordSignInInput,
  now: Date,
): Promise<SignInResult> {
  const email = normaliseEmail(input.email);
  await consumeSignInAttempt(email, now);
  const credential = await readCredential(email);
  const session = await readPasswordSession(email, input.password, credential);
  await forgetSignInAttempts(email);
  try {
    await settleChosenPassword(email, credential, input.newPassword);
    return await completeSignIn(session, await readSignedInSummary(credential.accountId), now);
  } catch (error) {
    await deleteSessionOfToken(session.token);
    throw error;
  }
}

// @FollowsBlueprint named-domain-error
export class PasswordAccountNotFoundError extends Error {
  override readonly name = 'PasswordAccountNotFoundError';
}

export type PasswordResetInput = z.infer<typeof passwordResetInputSchema>;

// @FollowsBlueprint service-orchestration
export async function resetPassword(input: PasswordResetInput): Promise<void> {
  const email = normaliseEmail(input.email);
  const passwordHash = await hashWithFreshSalt(input.temporaryPassword);
  const accountId = await runInOneTransaction(async (executor) => {
    const resetAccountId = await replacePassword(executor, {
      email,
      passwordHash,
      mustChoosePassword: true,
    });
    if (resetAccountId === null) return null;
    await deleteAccountSessions(resetAccountId, executor);
    await forgetSignInAttempts(email, executor);
    return resetAccountId;
  });
  if (accountId === null) {
    throw new PasswordAccountNotFoundError('no password account for this email');
  }
  addWideEventFields({ 'auth.is_password_reset': true });
}
