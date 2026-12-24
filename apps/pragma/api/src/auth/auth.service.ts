import { randomBytes } from 'node:crypto';
import {
  type AppConfig,
  deleteAllAttemptBuckets,
  didInsertInitialAppConfig,
  loadAppConfig,
  updateAppConfig,
} from './auth.repository';
import { deleteEverySession, runInOneCredentialTransaction } from './credentials.repository';
import { hashPassword } from './password-hash.utils';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const HMAC_KEY_BYTES = 32;

export async function getAppConfig(): Promise<AppConfig | null> {
  return await loadAppConfig();
}

export type BootstrapResult = { kind: 'ok' } | { kind: 'already-bootstrapped' };

export async function bootstrapAuth(password: string, now: Date): Promise<BootstrapResult> {
  const existing = await loadAppConfig();
  if (existing !== null) return { kind: 'already-bootstrapped' };
  const hash = await hashPassword(password);
  const hmacKey = randomBytes(HMAC_KEY_BYTES);
  const isBootstrapped = await didInsertInitialAppConfig(hash, hmacKey, now);
  addWideEventFields({ 'auth.is_bootstrapped': isBootstrapped });
  return isBootstrapped ? { kind: 'ok' } : { kind: 'already-bootstrapped' };
}

export type RotateResult = { kind: 'ok' } | { kind: 'not-bootstrapped' };

export async function rotatePassword(password: string, now: Date): Promise<RotateResult> {
  const existing = await loadAppConfig();
  if (existing === null) return { kind: 'not-bootstrapped' };
  const hash = await hashPassword(password);
  const hmacKey = randomBytes(HMAC_KEY_BYTES);
  await runInOneCredentialTransaction(async (executor) => {
    await updateAppConfig(executor, hash, hmacKey, now);
    await deleteEverySession(executor);
  });
  addWideEventFields({ 'auth.is_password_rotated': true });
  return { kind: 'ok' };
}

export async function resetAllRateLimits(): Promise<void> {
  await deleteAllAttemptBuckets();
}
