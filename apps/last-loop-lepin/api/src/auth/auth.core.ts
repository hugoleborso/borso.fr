import {
  PASSWORD_RESET_MAXIMUM_REQUESTS,
  PASSWORD_RESET_WINDOW_MINUTES,
  PASSWORD_SIGN_IN_MAXIMUM_ATTEMPTS,
  PASSWORD_SIGN_IN_WINDOW_MINUTES,
} from '@domain/account-limits.core';
import type { SignInMethod } from './auth.schema';

export type AuthDenialReason =
  | 'invalid-token'
  | 'email-unverified'
  | 'misconfigured'
  | 'invalid-credentials'
  | 'too-many-attempts'
  | 'email-uses-google'
  | 'email-uses-password'
  | 'password-change-required'
  | 'reset-link-expired';

/**
 * @Blueprint core-lookup-table
 * @BlueprintName Core Lookup Table
 * @BlueprintUsage Use for a total mapping from a domain union onto values, so a new case is a type error rather than a missing branch.
 * @BlueprintDescription Freezes the mapping as one `as const` record and reads it through a total function whose return type is derived from the table, so adding a reason without a status fails to compile and the function itself holds no condition.
 */
const HTTP_STATUS_BY_DENIAL_REASON = {
  'invalid-token': 401,
  'email-unverified': 403,
  misconfigured: 500,
  'invalid-credentials': 401,
  'too-many-attempts': 429,
  'email-uses-google': 409,
  'email-uses-password': 409,
  'password-change-required': 409,
  'reset-link-expired': 410,
} as const;

export type AuthDenialStatus =
  (typeof HTTP_STATUS_BY_DENIAL_REASON)[keyof typeof HTTP_STATUS_BY_DENIAL_REASON];

export function httpStatusForAuthDenial(reason: AuthDenialReason): AuthDenialStatus {
  return HTTP_STATUS_BY_DENIAL_REASON[reason];
}

const STATE_CHANGING_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const LIST_SEPARATOR = ',';

function splitList(raw: string | undefined): readonly string[] {
  if (raw === undefined) return [];
  return raw
    .split(LIST_SEPARATOR)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function parseAllowedOrigins(raw: string | undefined): readonly string[] | null {
  const origins = splitList(raw);
  if (origins.length === 0) return null;
  return origins;
}

// @FollowsBlueprint core-decision
export function isRequestOriginRejected(
  method: string,
  origin: string | undefined,
  allowedOriginRaw: string | undefined,
): boolean {
  if (!STATE_CHANGING_METHODS.has(method)) return false;
  const allowed = parseAllowedOrigins(allowedOriginRaw);
  if (allowed === null) return false;
  return !allowed.some((allowedOrigin) => allowedOrigin === origin);
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseEmailList(raw: string | undefined): readonly string[] {
  return splitList(raw).map(normaliseEmail);
}

// @FollowsBlueprint core-decision
export function isOrganiser(
  email: string,
  signInMethod: SignInMethod | null,
  organiserEmails: readonly string[],
  bootstrapEmails: readonly string[],
): boolean {
  if (signInMethod !== 'google') return false;
  const candidate = normaliseEmail(email);
  return [...organiserEmails, ...bootstrapEmails].some(
    (organiserEmail) => normaliseEmail(organiserEmail) === candidate,
  );
}

export type AccountAccess = 'any-account' | 'organiser';

export type AccessDecision<Account> =
  | { readonly ok: true; readonly account: Account }
  | { readonly ok: false; readonly error: 'sign-in-required'; readonly status: 401 }
  | { readonly ok: false; readonly error: 'organiser-required'; readonly status: 403 };

// @FollowsBlueprint core-decision
export function decideAccountAccess<Account extends { readonly isOrganiser: boolean }>(
  access: AccountAccess,
  account: Account | null,
): AccessDecision<Account> {
  if (account === null) return { ok: false, error: 'sign-in-required', status: 401 };
  if (access === 'organiser' && !account.isOrganiser) {
    return { ok: false, error: 'organiser-required', status: 403 };
  }
  return { ok: true, account };
}

export const SESSION_COOKIE_NAME = 'lastloop_session';

// @FollowsBlueprint core-decision
export function signInMethodOf(
  hasGoogleSignIn: boolean,
  hasPasswordSignIn: boolean,
): SignInMethod | null {
  if (hasGoogleSignIn) return 'google';
  if (hasPasswordSignIn) return 'password';
  return null;
}

export interface GoogleAccountCandidates {
  readonly subjectOwnerId: string | null;
  readonly takenOverAccountId: string | null;
  readonly googleSubject: string;
}

export function chooseGoogleAccountId(candidates: GoogleAccountCandidates): string {
  return candidates.subjectOwnerId ?? candidates.takenOverAccountId ?? candidates.googleSubject;
}

export function accountReleasingTheEmail(
  emailHolderId: string | null,
  accountId: string,
): string | null {
  return emailHolderId === accountId ? null : emailHolderId;
}

const SECONDS_PER_DAY = 86_400;
const SESSION_TTL_DAYS = 30;
export const SESSION_TTL_SECONDS = SESSION_TTL_DAYS * SECONDS_PER_DAY;

const MILLISECONDS_PER_MINUTE = 60_000;

export interface AttemptBudget {
  readonly maximumAttempts: number;
  readonly windowMilliseconds: number;
}

export const PASSWORD_SIGN_IN_BUDGET: AttemptBudget = {
  maximumAttempts: PASSWORD_SIGN_IN_MAXIMUM_ATTEMPTS,
  windowMilliseconds: PASSWORD_SIGN_IN_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export const PASSWORD_RESET_BUDGET: AttemptBudget = {
  maximumAttempts: PASSWORD_RESET_MAXIMUM_REQUESTS,
  windowMilliseconds: PASSWORD_RESET_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export function windowFloorFor(now: Date, budget: AttemptBudget): Date {
  return new Date(now.getTime() - budget.windowMilliseconds);
}

// @FollowsBlueprint core-decision
export function isOverBudget(attemptsInWindow: number, budget: AttemptBudget): boolean {
  return attemptsInWindow > budget.maximumAttempts;
}

const PASSWORD_RESET_TOKEN_PATTERN = /^[\w-]{1,128}$/;

// @FollowsBlueprint core-decision
export function isPasswordResetTokenMalformed(token: string): boolean {
  return !PASSWORD_RESET_TOKEN_PATTERN.test(token);
}
