import { z } from 'zod';

export const UNKNOWN_FAILURE_CODE = 'unexpected-failure';

const failureSchema = z.object({ error: z.string() });

export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function readFailureCode(body: unknown): string {
  const failure = failureSchema.safeParse(body);
  return failure.success ? failure.data.error : UNKNOWN_FAILURE_CODE;
}

export type AccountRefusalKey =
  | 'refusal.sign-in-refused'
  | 'refusal.email-taken'
  | 'refusal.link-expired'
  | 'refusal.passkey-refused'
  | 'refusal.passkey-cancelled'
  | 'refusal.google-unavailable'
  | 'refusal.session-required'
  | 'refusal.invalid-input'
  | 'refusal.unexpected';

const KEY_BY_CODE: ReadonlyMap<string, AccountRefusalKey> = new Map<string, AccountRefusalKey>([
  ['sign-in-refused', 'refusal.sign-in-refused'],
  ['email-taken', 'refusal.email-taken'],
  ['link-expired', 'refusal.link-expired'],
  ['passkey-refused', 'refusal.passkey-refused'],
  ['google-unavailable', 'refusal.google-unavailable'],
  ['session-required', 'refusal.session-required'],
  ['invalid-input', 'refusal.invalid-input'],
]);

const CLOSED_PASSKEY_PROMPT_NAMES: ReadonlySet<string> = new Set(['NotAllowedError', 'AbortError']);

// @FollowsBlueprint core-error-to-key
export function selectRefusalKey(failure: unknown): AccountRefusalKey {
  if (failure instanceof ApiError) return KEY_BY_CODE.get(failure.code) ?? 'refusal.unexpected';
  if (failure instanceof Error && CLOSED_PASSKEY_PROMPT_NAMES.has(failure.name)) {
    return 'refusal.passkey-cancelled';
  }
  return 'refusal.unexpected';
}
