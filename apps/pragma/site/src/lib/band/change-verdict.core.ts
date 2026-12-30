import { canAnswerEndedSession, isEndedSessionBody } from '../session-end.core';
import { DELETE_METHOD } from './earlier-change.core';

const SECOND_IN_MILLISECONDS = 1_000;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * SECOND_IN_MILLISECONDS;
const LONGEST_WAIT_IN_DAYS = 14;
const FIRST_REFUSED_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const REQUEST_TIMEOUT_STATUS = 408;
const TOO_MANY_REQUESTS_STATUS = 429;
const SERVER_ERROR_STATUS = 500;
const BAD_GATEWAY_STATUS = 502;
const UNAVAILABLE_STATUS = 503;
const GATEWAY_TIMEOUT_STATUS = 504;
const WAIT_GROWTH = 2;
const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([
  REQUEST_TIMEOUT_STATUS,
  TOO_MANY_REQUESTS_STATUS,
  BAD_GATEWAY_STATUS,
  UNAVAILABLE_STATUS,
  GATEWAY_TIMEOUT_STATUS,
]);

export const SERVER_ERRORS_BEFORE_SETTING_ASIDE = 8;

export interface ServerAnswer {
  readonly status: number;
  readonly body: unknown;
}

export interface SentChange {
  readonly serverErrors: number;
  readonly triesBefore: number;
  readonly mutations: readonly { readonly type: string }[];
  readonly earlier: { readonly method: string } | null;
}

export type ChangeVerdict =
  | { readonly kind: 'session-ended' }
  | { readonly kind: 'accepted' }
  | { readonly kind: 'refused' }
  | { readonly kind: 'set-aside' }
  | {
      readonly kind: 'try-again';
      readonly serverErrors: number;
      readonly waitMilliseconds: number | null;
    };

export function selectServerErrorWait(serverErrors: number): number {
  return SECOND_IN_MILLISECONDS * WAIT_GROWTH ** (serverErrors - 1);
}

function judgeServerError(serverErrors: number): ChangeVerdict {
  if (serverErrors >= SERVER_ERRORS_BEFORE_SETTING_ASIDE) return { kind: 'set-aside' };
  return { kind: 'try-again', serverErrors, waitMilliseconds: selectServerErrorWait(serverErrors) };
}

function isDeletionSentAgain({ triesBefore, mutations, earlier }: SentChange): boolean {
  const isMaybeSentBefore = triesBefore > 0 || earlier !== null;
  const isDeletion = mutations[0]?.type === 'delete' || earlier?.method === DELETE_METHOD;
  return isMaybeSentBefore && isDeletion;
}

export function isRefusedStatus(status: number): boolean {
  return status >= FIRST_REFUSED_STATUS;
}

// @FollowsBlueprint core-decision
export function judgeAnswer({ status, body }: ServerAnswer, change: SentChange): ChangeVerdict {
  const { serverErrors } = change;
  if (canAnswerEndedSession(status) && isEndedSessionBody(body)) return { kind: 'session-ended' };
  if (status === SERVER_ERROR_STATUS) return judgeServerError(serverErrors + 1);
  if (TRANSIENT_STATUSES.has(status)) {
    return { kind: 'try-again', serverErrors, waitMilliseconds: null };
  }
  const isAlreadyDeleted = status === NOT_FOUND_STATUS && isDeletionSentAgain(change);
  const isRefused = isRefusedStatus(status) && !isAlreadyDeleted;
  return { kind: isRefused ? 'refused' : 'accepted' };
}

export function isExpired(madeAt: number, now: number): boolean {
  return now - madeAt > LONGEST_WAIT_IN_DAYS * DAY_IN_MILLISECONDS;
}
