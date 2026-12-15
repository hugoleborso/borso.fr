import { randomBytes, randomUUID } from 'node:crypto';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type AuthDenialReason,
  isOverBudget,
  normaliseEmail,
  PASSWORD_SIGN_IN_BUDGET,
  windowFloorFor,
} from './auth.core';
import {
  countSignInAttempt,
  deleteAccountSessions,
  didCreatePasswordAccount,
  didReplacePassword,
  findPasswordCredential,
  forgetSignInAttempts,
  isEmailHeldByGoogleAccount,
  listAccountSummaries,
  type PasswordCredential,
  purgeEndedSignInWindows,
} from './auth.repository';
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

export interface PasswordSignUpInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
}

// @FollowsBlueprint service-orchestration
export async function signUpWithPassword(
  input: PasswordSignUpInput,
  now: Date,
): Promise<SignInResult> {
  const email = normaliseEmail(input.email);
  if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');
  const identity = { id: randomUUID(), email, displayName: input.displayName.trim() };
  const passwordHash = await hashWithFreshSalt(input.password);
  if (!(await didCreatePasswordAccount({ identity, passwordHash }, now))) {
    throw denyPasswordSignIn('email-uses-password');
  }
  return startSession({ ...identity, signInMethod: 'password' }, now);
}

export interface PasswordSignInInput {
  readonly email: string;
  readonly password: string;
  readonly newPassword?: string | undefined;
}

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

async function settleChosenPassword(
  credential: PasswordCredential,
  newPassword: string | undefined,
): Promise<void> {
  if (!credential.mustChoosePassword) return;
  if (newPassword === undefined) throw denyPasswordSignIn('password-change-required');
  await didReplacePassword({
    email: credential.email,
    passwordHash: await hashWithFreshSalt(newPassword),
    mustChoosePassword: false,
  });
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
  await settleChosenPassword(credential, input.newPassword);
  const [account] = await listAccountSummaries([credential.accountId]);
  if (account === undefined) throw denyPasswordSignIn('invalid-credentials');
  return startSession(account, now);
}

// @FollowsBlueprint named-domain-error
export class PasswordAccountNotFoundError extends Error {
  override readonly name = 'PasswordAccountNotFoundError';
}

export interface PasswordResetInput {
  readonly email: string;
  readonly temporaryPassword: string;
}

// @FollowsBlueprint service-orchestration
export async function resetPassword(input: PasswordResetInput): Promise<void> {
  const email = normaliseEmail(input.email);
  const credential = await findPasswordCredential(email);
  if (credential === null) {
    throw new PasswordAccountNotFoundError(`no password account for "${email}"`);
  }
  await didReplacePassword({
    email,
    passwordHash: await hashWithFreshSalt(input.temporaryPassword),
    mustChoosePassword: true,
  });
  await deleteAccountSessions(credential.accountId);
  await forgetSignInAttempts(email);
  addWideEventFields({ 'auth.password_reset_account': credential.accountId });
}
