import type { SiteFailure } from './game-site.types';

const NOT_FOUND_STATUS = 404;
const GONE_STATUS = 410;
const FORBIDDEN_STATUS = 403;
const TOO_MANY_REQUESTS_STATUS = 429;
const UNANSWERED_STATUS = 'unanswered';

const REJECTION_BY_STATUS: Readonly<Record<number, 'absent' | 'refused'>> = {
  [NOT_FOUND_STATUS]: 'absent',
  [GONE_STATUS]: 'absent',
  [FORBIDDEN_STATUS]: 'refused',
  [TOO_MANY_REQUESTS_STATUS]: 'refused',
};

export type RejectedAnswer = { outcome: 'absent' } | SiteFailure;

// @FollowsBlueprint core-decision
export function nameRejectedAnswer(status: number): RejectedAnswer {
  const outcome = REJECTION_BY_STATUS[status] ?? 'unreadable';
  return outcome === 'absent' ? { outcome } : { outcome, status: String(status) };
}

export function nameUnansweredRequest(isStopped: boolean, isOnline: boolean): SiteFailure {
  if (isStopped) return { outcome: 'stopped' };
  return isOnline ? { outcome: 'refused', status: UNANSWERED_STATUS } : { outcome: 'offline' };
}
