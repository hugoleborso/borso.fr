import { createHash } from 'node:crypto';

const MILLISECONDS_PER_MINUTE = 60_000;
const BUCKET_KEY_SEPARATOR = '\n';
const SIGN_IN_WINDOW_MINUTES = 15;
const SIGN_IN_MAX_ATTEMPTS = 10;
const SIGN_UP_WINDOW_MINUTES = 60;
const SIGN_UP_MAX_ATTEMPTS = 20;
const ASSISTANT_REGISTRATION_WINDOW_MINUTES = 60;
const ASSISTANT_REGISTRATION_MAX_ATTEMPTS = 20;

export interface AttemptBudget {
  readonly scope: string;
  readonly maxAttempts: number;
  readonly windowMs: number;
}

export const SIGN_IN_BUDGET: AttemptBudget = {
  scope: 'sign-in',
  maxAttempts: SIGN_IN_MAX_ATTEMPTS,
  windowMs: SIGN_IN_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export const SIGN_UP_BUDGET: AttemptBudget = {
  scope: 'sign-up',
  maxAttempts: SIGN_UP_MAX_ATTEMPTS,
  windowMs: SIGN_UP_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export const ASSISTANT_REGISTRATION_BUDGET: AttemptBudget = {
  scope: 'assistant-registration',
  maxAttempts: ASSISTANT_REGISTRATION_MAX_ATTEMPTS,
  windowMs: ASSISTANT_REGISTRATION_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export function buildAttemptBucketKey(budget: AttemptBudget, clientAddress: string): string {
  return createHash('sha256')
    .update(`${budget.scope}${BUCKET_KEY_SEPARATOR}${clientAddress}`)
    .digest('hex');
}

export function deriveWindowFloor(now: Date, budget: AttemptBudget): Date {
  return new Date(now.getTime() - budget.windowMs);
}

// @FollowsBlueprint core-decision
export function isOverBudget(attemptsInWindow: number, budget: AttemptBudget): boolean {
  return attemptsInWindow > budget.maxAttempts;
}
