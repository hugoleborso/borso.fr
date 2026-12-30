import type { QueryRead } from '@borso/shared/query-cache/query-read';
import type { ParseKeys } from 'i18next';

export type AuthStep = 'register' | 'sign-in';

// @FollowsBlueprint core-view-intent
export function selectAuthStep(
  session: QueryRead<{ readonly registered: boolean }>,
  isPasskeySupported: boolean,
): AuthStep | null {
  if (!isPasskeySupported || session.data === undefined) return null;
  return session.data.registered ? 'sign-in' : 'register';
}

export interface FailedAuthRequest {
  readonly request: 'registration-options' | 'passkey';
  readonly status: number;
}

type FailureWithoutApiAnswer = 'prompt-cancelled' | 'unanswered';

export type AuthFailure = FailedAuthRequest | FailureWithoutApiAnswer;

const BAD_REQUEST_STATUS = 400;
const UNAUTHORISED_STATUS = 401;

const REFUSED_STATUSES: ReadonlySet<number> = new Set([BAD_REQUEST_STATUS, UNAUTHORISED_STATUS]);

const REFUSED_KEY_BY_REQUEST = {
  'registration-options': 'auth.error.code',
  passkey: 'auth.error.refused',
} as const satisfies Record<FailedAuthRequest['request'], ParseKeys>;

const KEY_WITHOUT_API_ANSWER = {
  'prompt-cancelled': 'auth.error.cancelled',
  unanswered: 'auth.error.generic',
} as const satisfies Record<FailureWithoutApiAnswer, ParseKeys>;

const CANCELLED_PROMPT_ERROR_NAMES: ReadonlySet<string> = new Set([
  'AbortError',
  'NotAllowedError',
]);

export function isCancelledPrompt(error: unknown): boolean {
  return error instanceof Error && CANCELLED_PROMPT_ERROR_NAMES.has(error.name);
}

export function selectAuthErrorKey(failure: AuthFailure): ParseKeys {
  if (typeof failure === 'string') return KEY_WITHOUT_API_ANSWER[failure];
  if (!REFUSED_STATUSES.has(failure.status)) return 'auth.error.generic';
  return REFUSED_KEY_BY_REQUEST[failure.request];
}

export function canSubmitBootstrapCode(code: string, isSubmitting: boolean): boolean {
  return code.trim() !== '' && !isSubmitting;
}
