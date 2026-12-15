import { randomBytes, randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type AuthDenialReason,
  isOverBudget,
  normaliseEmail,
  PASSWORD_SIGN_IN_BUDGET,
  windowFloorFor,
} from './auth.core';
import {
  deleteAccountSessions,
  isEmailHeldByGoogleAccount,
  listAccountSummaries,
  runInOneTransaction,
} from './auth.repository';
import {
  countSignInAttempt,
  didClaimPasswordCredential,
  findPasswordCredential,
  forgetSignInAttempts,
  insertPasswordAccount,
  type PasswordCredential,
  purgeEndedSignInWindows,
  replacePassword,
  replaceVerifiedPassword,
  type VerifiedPasswordReplacement,
} from './password-account.repository';
import type {
  passwordResetInputSchema,
  passwordSignInInputSchema,
  passwordSignUpInputSchema,
} from './auth.schema';
import { AuthDeniedError, type SignInResult, startSession } from './auth.service';
import { hashPassword, isPasswordMatchingHash } from './password-hash.utils';

const SALT_BYTES = 16;

async function hashWithFreshSalt(password: string): Promise<string> {
  return hashPassword(password, randomBytes(SALT_BYTES));
}

function denyPasswordSignIn(reason: AuthDenialReason): AuthDeniedError {
  addWideEventFields({ 'auth.denial': reason });
  return new AuthDeniedError(reason);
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
  const signUp = await runInOneTransaction(async (executor) => {
    if (!(await didClaimPasswordCredential(executor, { identity, passwordHash }, now))) return null;
    await insertPasswordAccount(executor, identity, now);
    return startSession({ ...identity, signInMethod: 'password' }, now, executor);
  });
  if (signUp === null) throw denyPasswordSignIn('email-uses-password');
  return signUp;
}

export type PasswordSignInInput = z.infer<typeof passwordSignInInputSchema>;

async function consumeSignInAttempt(email: string, now: Date): Promise<void> {
  const windowFloor = windowFloorFor(now, PASSWORD_SIGN_IN_BUDGET);
  await purgeEndedSignInWindows(windowFloor);
  const attempts = await countSignInAttempt(email, now, windowFloor);
  if (isOverBudget(attempts, PASSWORD_SIGN_IN_BUDGET)) {
    throw denyPasswordSignIn('too-many-attempts');
  }
}

async function readMatchingCredential(
  email: string,
  password: string,
): Promise<PasswordCredential> {
  const credential = await findPasswordCredential(email);
  if (credential === null) {
    if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');
    throw denyPasswordSignIn('invalid-credentials');
  }
  if (!(await isPasswordMatchingHash(password, credential.passwordHash))) {
    throw denyPasswordSignIn('invalid-credentials');
  }
  return credential;
}

async function buildSettledPassword(
  credential: PasswordCredential,
  newPassword: string | undefined,
): Promise<VerifiedPasswordReplacement> {
  const settled = {
    email: credential.email,
    verifiedPasswordHash: credential.passwordHash,
    mustChoosePassword: false,
  };
  if (!credential.mustChoosePassword) {
    return { ...settled, passwordHash: credential.passwordHash };
  }
  if (newPassword === undefined) throw denyPasswordSignIn('password-change-required');
  return { ...settled, passwordHash: await hashWithFreshSalt(newPassword) };
}

// @FollowsBlueprint service-orchestration
export async function signInWithPassword(
  input: PasswordSignInInput,
  now: Date,
): Promise<SignInResult> {
  const email = normaliseEmail(input.email);
  await consumeSignInAttempt(email, now);
  const credential = await readMatchingCredential(email, input.password);
  await forgetSignInAttempts(email);
  const settled = await buildSettledPassword(credential, input.newPassword);
  return runInOneTransaction(async (executor) => {
    const accountId = await replaceVerifiedPassword(executor, settled);
    if (accountId === null) throw denyPasswordSignIn('invalid-credentials');
    const [account] = await listAccountSummaries([accountId], executor);
    if (account === undefined) throw denyPasswordSignIn('invalid-credentials');
    return startSession(account, now, executor);
  });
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
    throw new PasswordAccountNotFoundError(`no password account for "${email}"`);
  }
  addWideEventFields({ 'auth.password_reset_account': accountId });
}
