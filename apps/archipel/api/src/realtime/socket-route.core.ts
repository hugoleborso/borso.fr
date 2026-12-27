import { parseTableEntryFrame, type SeaMode } from '@domain/table-entry.core';

export interface SocketEvent {
  readonly requestContext: { readonly connectionId?: string; readonly routeKey?: string };
  readonly queryStringParameters?: Record<string, string | undefined> | null;
  readonly body?: string | null;
}

export type SocketRoute =
  | { readonly kind: 'refuse' }
  | { readonly kind: 'ignore' }
  | { readonly kind: 'close'; readonly connectionId: string }
  | { readonly kind: 'admit'; readonly joinCode: string; readonly token: string | null }
  | {
      readonly kind: 'enter';
      readonly connectionId: string;
      readonly joinCode: string;
      readonly token: string | null;
      readonly sea: SeaMode | null;
    };

export type AdmittingRoute = Extract<SocketRoute, { readonly kind: 'admit' }>;
export type EnteringRoute = Extract<SocketRoute, { readonly kind: 'enter' }>;
export type ClosingRoute = Extract<SocketRoute, { readonly kind: 'close' }>;

export const GONE_STATUS_CODE = 410;
const REFUSED_STATUS = 400;
const ACCEPTED_STATUS = 200;

const CONNECT_ROUTE = '$connect';
const DISCONNECT_ROUTE = '$disconnect';
const DEFAULT_ROUTE = '$default';

function selectAdmission(query: SocketEvent['queryStringParameters']): SocketRoute {
  if (query === null || query === undefined) return { kind: 'refuse' };
  const joinCode = query.code;
  if (joinCode === undefined || joinCode.length === 0) return { kind: 'refuse' };
  return { kind: 'admit', joinCode, token: query.token ?? null };
}

function selectEntry(connectionId: string, body: SocketEvent['body']): SocketRoute {
  const entry = parseTableEntryFrame(body);
  if (entry === null) return { kind: 'ignore' };
  return { kind: 'enter', connectionId, joinCode: entry.code, token: entry.token, sea: entry.sea };
}

// @FollowsBlueprint core-reading-a-vendor-event
export function selectSocketRoute(event: SocketEvent): SocketRoute {
  const { connectionId, routeKey } = event.requestContext;
  if (connectionId === undefined) return { kind: 'refuse' };
  if (routeKey === DISCONNECT_ROUTE) return { kind: 'close', connectionId };
  if (routeKey === CONNECT_ROUTE) return selectAdmission(event.queryStringParameters);
  if (routeKey === DEFAULT_ROUTE) return selectEntry(connectionId, event.body);
  return { kind: 'ignore' };
}

export function isAdmittingRoute(route: SocketRoute): route is AdmittingRoute {
  return route.kind === 'admit';
}

export function isEnteringRoute(route: SocketRoute): route is EnteringRoute {
  return route.kind === 'enter';
}

export function isClosingRoute(route: SocketRoute): route is ClosingRoute {
  return route.kind === 'close';
}

export function selectRouteStatus(route: SocketRoute): number {
  return route.kind === 'refuse' ? REFUSED_STATUS : ACCEPTED_STATUS;
}
