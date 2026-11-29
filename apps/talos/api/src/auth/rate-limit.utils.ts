const AUTHENTICATION_WINDOW_MINUTES = 15;
const AUTHENTICATION_MAXIMUM_ATTEMPTS = 10;
const CLIENT_REGISTRATION_WINDOW_MINUTES = 60;
const CLIENT_REGISTRATION_MAXIMUM_ATTEMPTS = 10;
const MILLISECONDS_PER_MINUTE = 60 * 1000;

export interface RateLimitBudget {
  readonly maxAttempts: number;
  readonly windowMs: number;
}

export interface RateBucket {
  readonly attempts: number;
  readonly windowStartedAt: number;
}

export type AttemptPurpose = 'authentication' | 'client-registration';

export const AUTHENTICATION_BUDGET: RateLimitBudget = {
  maxAttempts: AUTHENTICATION_MAXIMUM_ATTEMPTS,
  windowMs: AUTHENTICATION_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
};

export const ATTEMPT_BUDGETS = {
  authentication: AUTHENTICATION_BUDGET,
  'client-registration': {
    maxAttempts: CLIENT_REGISTRATION_MAXIMUM_ATTEMPTS,
    windowMs: CLIENT_REGISTRATION_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE,
  },
} as const satisfies Readonly<Record<AttemptPurpose, RateLimitBudget>>;

// @FollowsBlueprint utils-pure-module
export function windowFloorFor(now: Date, budget: RateLimitBudget): Date {
  return new Date(now.getTime() - budget.windowMs);
}

export function isRateLimited(bucket: RateBucket, budget: RateLimitBudget): boolean {
  return bucket.attempts > budget.maxAttempts;
}

export function selectAttemptKey(addressHash: string, purpose: AttemptPurpose): string {
  return purpose === 'authentication' ? addressHash : `${purpose}:${addressHash}`;
}
