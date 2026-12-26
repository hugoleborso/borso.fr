import { isReadMethod, WRITTEN_API_ROOTS } from './stale-scope.core';

const PATH_SEPARATOR = '/';
const API_SEGMENT = 'api';
const PARAMETER_PREFIX = ':';
const EVERY_PATH_BELOW = '*';
const EVERY_WRITE_METHOD = 'ANY';

export const KEPT_API_ROOTS = [...WRITTEN_API_ROOTS, 'assistant-grants', 'notifications'] as const;

export type UnkeptWriteReason =
  | 'holds-a-secret'
  | 'has-its-own-queue'
  | 'needs-the-network-now'
  | 'writes-nothing';

export interface UnkeptWrite {
  readonly method: 'DELETE' | 'PATCH' | 'POST' | 'PUT' | typeof EVERY_WRITE_METHOD;
  readonly path: string;
  readonly reason: UnkeptWriteReason;
}

export const UNKEPT_WRITES: readonly UnkeptWrite[] = [
  { method: 'ANY', path: '/api/admin/*', reason: 'holds-a-secret' },
  { method: 'ANY', path: '/api/auth/*', reason: 'holds-a-secret' },
  { method: 'PUT', path: '/api/me/password', reason: 'holds-a-secret' },
  { method: 'POST', path: '/api/me/passkeys', reason: 'holds-a-secret' },
  { method: 'POST', path: '/api/me/passkeys/options', reason: 'holds-a-secret' },
  { method: 'PATCH', path: '/api/me/passkeys/:passkeyId', reason: 'needs-the-network-now' },
  { method: 'DELETE', path: '/api/me/passkeys/:passkeyId', reason: 'needs-the-network-now' },
  { method: 'POST', path: '/api/me/calendar-feeds', reason: 'holds-a-secret' },
  { method: 'ANY', path: '/api/notifications/subscriptions', reason: 'holds-a-secret' },
  { method: 'ANY', path: '/api/oauth/*', reason: 'holds-a-secret' },
  { method: 'ANY', path: '/oauth/*', reason: 'holds-a-secret' },
  {
    method: 'POST',
    path: '/api/concert-registrations/concerts/:sessionId/registrations',
    reason: 'holds-a-secret',
  },
  { method: 'POST', path: '/api/audience/concerts/:sessionId/ballot', reason: 'holds-a-secret' },
  {
    method: 'POST',
    path: '/api/audience/concerts/:sessionId/rounds',
    reason: 'needs-the-network-now',
  },
  {
    method: 'POST',
    path: '/api/concert-registrations/concerts/:sessionId/poster-upload',
    reason: 'needs-the-network-now',
  },
  { method: 'ANY', path: '/api/uploads/*', reason: 'needs-the-network-now' },
  { method: 'POST', path: '/api/takes/sign', reason: 'needs-the-network-now' },
  { method: 'POST', path: '/api/spotify/authorization', reason: 'needs-the-network-now' },
  { method: 'PUT', path: '/api/setlists/:id/spotify-playlist', reason: 'needs-the-network-now' },
  { method: 'ANY', path: '/mcp', reason: 'needs-the-network-now' },
  { method: 'ANY', path: '/api/__test/*', reason: 'needs-the-network-now' },
  { method: 'POST', path: '/api/takes', reason: 'has-its-own-queue' },
  { method: 'POST', path: '/api/read-batch', reason: 'writes-nothing' },
];

function splitPath(path: string): readonly string[] {
  return path.split(PATH_SEPARATOR).filter((segment) => segment.length > 0);
}

function isMatchingPath(pattern: readonly string[], segments: readonly string[]): boolean {
  const isOpenEnded = pattern.at(-1) === EVERY_PATH_BELOW;
  const expected = isOpenEnded ? pattern.slice(0, -1) : pattern;
  const hasExpectedLength = isOpenEnded || segments.length === expected.length;
  return (
    hasExpectedLength &&
    expected.every(
      (segment, index) => segment.startsWith(PARAMETER_PREFIX) || segment === segments[index],
    )
  );
}

// @FollowsBlueprint core-decision
export function findUnkeptWrite(method: string, path: string): UnkeptWrite | null {
  const segments = splitPath(path);
  return (
    UNKEPT_WRITES.find(
      (unkept) =>
        [EVERY_WRITE_METHOD, method.toUpperCase()].includes(unkept.method) &&
        isMatchingPath(splitPath(unkept.path), segments),
    ) ?? null
  );
}

export function isKeptWrite(method: string, path: string): boolean {
  if (isReadMethod(method)) return false;
  const [prefix, root] = splitPath(path);
  const isKeptRoot = prefix === API_SEGMENT && KEPT_API_ROOTS.some((kept) => kept === root);
  return isKeptRoot && findUnkeptWrite(method, path) === null;
}
