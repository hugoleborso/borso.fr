// @FollowsBlueprint core-lookup-table
export const PRAGMA_REQUEST_HEADERS = {
  ballotToken: 'x-ballot-token',
  idempotencyKey: 'idempotency-key',
  ifNoneMatch: 'if-none-match',
  realtimeClient: 'x-pragma-client',
  registrationToken: 'x-registration-token',
  tries: 'x-pragma-tries',
  waitedMilliseconds: 'x-pragma-waited-ms',
} as const;

export type PragmaRequestHeader =
  (typeof PRAGMA_REQUEST_HEADERS)[keyof typeof PRAGMA_REQUEST_HEADERS];

export const PRAGMA_REQUEST_HEADER_NAMES: readonly PragmaRequestHeader[] =
  Object.values(PRAGMA_REQUEST_HEADERS);
