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
  readonly serverErrors: number;
  readonly isDeletionSentAgain: boolean;
}

export type ChangeVerdict =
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

// @FollowsBlueprint core-decision
export function judgeAnswer(answer: ServerAnswer): ChangeVerdict {
  const { status, serverErrors, isDeletionSentAgain } = answer;
  if (status === SERVER_ERROR_STATUS) return judgeServerError(serverErrors + 1);
  if (TRANSIENT_STATUSES.has(status)) {
    return { kind: 'try-again', serverErrors, waitMilliseconds: null };
  }
  const isAlreadyDeleted = isDeletionSentAgain && status === NOT_FOUND_STATUS;
  const isAccepted = status < FIRST_REFUSED_STATUS || isAlreadyDeleted;
  return { kind: isAccepted ? 'accepted' : 'refused' };
}

export function isExpired(madeAt: number, now: number): boolean {
  return now - madeAt > LONGEST_WAIT_IN_DAYS * DAY_IN_MILLISECONDS;
}
