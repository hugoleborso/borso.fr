import type { ParseKeys } from 'i18next';

export type AuthStep = 'register' | 'sign-in';

// @FollowsBlueprint core-view-intent
export function selectAuthStep(isRegistered: boolean): AuthStep {
  return isRegistered ? 'sign-in' : 'register';
}

export interface AuthFailure {
  readonly request: 'registration-options' | 'passkey';
  readonly status: number;
}

const BAD_REQUEST_STATUS = 400;
const UNAUTHORISED_STATUS = 401;

const REFUSED_STATUSES: ReadonlySet<number> = new Set([BAD_REQUEST_STATUS, UNAUTHORISED_STATUS]);

const REFUSED_KEY_BY_REQUEST = {
  'registration-options': 'auth.error.code',
  passkey: 'auth.error.refused',
} as const satisfies Record<AuthFailure['request'], ParseKeys>;

export function selectAuthErrorKey(failure: AuthFailure | null): ParseKeys {
  if (failure === null) return 'auth.error.cancelled';
  if (!REFUSED_STATUSES.has(failure.status)) return 'auth.error.generic';
  return REFUSED_KEY_BY_REQUEST[failure.request];
}

export function canSubmitBootstrapCode(code: string): boolean {
  return code.trim().length > 0;
}
