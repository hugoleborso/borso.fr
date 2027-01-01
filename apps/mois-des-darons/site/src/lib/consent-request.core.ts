import { ApiError } from '@borso/shared/http/api-failure';

const BAD_REQUEST = 400;
const INVALID_REQUEST_CODE = 'authorization-request-invalid';
const MILLISECONDS_PER_SECOND = 1_000;
const RETRIES_OF_A_READ = 1;
const QUERY_MARK = /^\?/u;

interface ConsentRequest {
  readonly clientId: string;
  readonly expiresAt: number;
}

// @FollowsBlueprint core-projection
export function readConsentRequest(search: string): ConsentRequest {
  const parameters = new URLSearchParams(search);
  return {
    clientId: parameters.get('client_id') ?? '',
    expiresAt: Number(parameters.get('exp')) * MILLISECONDS_PER_SECOND,
  };
}

export function refuseExpiredRequest({ expiresAt }: ConsentRequest, now: Date): void {
  if (expiresAt <= now.getTime()) throw new ApiError(BAD_REQUEST, INVALID_REQUEST_CODE);
}

export function isInvalidRequest(failure: unknown): boolean {
  return failure instanceof ApiError && failure.code === INVALID_REQUEST_CODE;
}

export function shouldAskAgain(failureCount: number, failure: unknown): boolean {
  return failureCount < RETRIES_OF_A_READ && !isInvalidRequest(failure);
}

export function selectSignedQuery(search: string): string {
  return search.replace(QUERY_MARK, '');
}

export function selectReturnHost(search: string): string | null {
  const address = String(new URLSearchParams(search).get('redirect_uri'));
  try {
    return new URL(address).host;
  } catch {
    return null;
  }
}
