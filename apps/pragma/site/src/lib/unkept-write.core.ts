import { isKeptWrite } from '@domain/kept-write.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';

const HEADERS_OF_A_WRITE_SENT_APART = [
  PRAGMA_REQUEST_HEADERS.idempotencyKey,
  PRAGMA_REQUEST_HEADERS.ballotToken,
  PRAGMA_REQUEST_HEADERS.registrationToken,
] as const;

const ANY_ORIGIN = 'http://pragma.invalid';

// @FollowsBlueprint core-decision
export function nameWriteNobodyKeeps(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
): string | null {
  const method = init?.method ?? 'GET';
  const { pathname } = new URL(input instanceof Request ? input.url : input, ANY_ORIGIN);
  const headers = new Headers(init?.headers);
  const isSentApart = HEADERS_OF_A_WRITE_SENT_APART.some((name) => headers.has(name));
  return isKeptWrite(method, pathname) && !isSentApart ? `${method} ${pathname}` : null;
}
