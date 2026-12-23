import type { z } from 'zod';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { sendPasswordResetEmail } from './account-handling.adapter';
import { isOverBudget, normaliseEmail, PASSWORD_RESET_BUDGET, windowFloorFor } from './auth.core';
import {
  deleteAccountSessions,
  isEmailHeldByGoogleAccount,
  runInOneTransaction,
} from './auth.repository';
import type { newPasswordInputSchema, passwordResetRequestInputSchema } from './auth.schema';
import {
  countPasswordResetRequest,
  findPasswordCredential,
  forgetSignInAttempts,
  purgeEndedPasswordResetWindows,
  replacePasswordOfAccount,
  spendPasswordResetToken,
} from './password-account.repository';
import { denyPasswordSignIn } from './password-account.service';
import { hashWithFreshSalt } from './password-hash.utils';

async function consumeResetRequest(email: string, now: Date): Promise<void> {
  const windowFloor = windowFloorFor(now, PASSWORD_RESET_BUDGET);
  await purgeEndedPasswordResetWindows(windowFloor);
  const requests = await countPasswordResetRequest(email, now, windowFloor);
  if (isOverBudget(requests, PASSWORD_RESET_BUDGET)) throw denyPasswordSignIn('too-many-attempts');
}

export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestInputSchema>;

// @FollowsBlueprint service-orchestration
export async function requestPasswordReset(
  input: PasswordResetRequestInput,
  now: Date,
): Promise<void> {
  const email = normaliseEmail(input.email);
  await consumeResetRequest(email, now);
  if (await isEmailHeldByGoogleAccount(email)) throw denyPasswordSignIn('email-uses-google');
  const credential = await findPasswordCredential(email);
  if (credential === null) return;
  await sendPasswordResetEmail(email);
}

export type NewPasswordInput = z.infer<typeof newPasswordInputSchema>;

// @FollowsBlueprint service-orchestration
export async function chooseNewPassword(input: NewPasswordInput, now: Date): Promise<void> {
  const passwordHash = await hashWithFreshSalt(input.password);
  const resetAccountId = await runInOneTransaction(async (executor) => {
    const accountId = await spendPasswordResetToken(executor, input.token, now);
    if (accountId === null) return null;
    const email = await replacePasswordOfAccount(executor, { accountId, passwordHash });
    if (email === null) return null;
    await deleteAccountSessions(accountId, executor);
    await forgetSignInAttempts(email, executor);
    return accountId;
  });
  if (resetAccountId === null) throw denyPasswordSignIn('reset-link-expired');
  addWideEventFields({ 'auth.password_reset_account': resetAccountId });
}
