import { findGameIdForSocket } from '../games/games.service';
import { normalizeJoinCode } from '@domain/join-code.core';
import { forgetConnection, rememberConnection } from './realtime.repository';
import {
  type ClosingRoute,
  isClosingRoute,
  isOpeningRoute,
  type OpeningRoute,
  selectRouteStatus,
  selectSocketRoute,
} from './socket-route.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const ACCEPTED = 200;
const REFUSED = 400;
const UNKNOWN_GAME = 'game-not-found';

export interface SocketEvent {
  readonly requestContext: { readonly connectionId?: string; readonly routeKey?: string };
  readonly queryStringParameters?: Record<string, string | undefined> | null;
}

export interface SocketReply {
  readonly statusCode: number;
}

async function openConnection(route: OpeningRoute): Promise<SocketReply> {
  const gameId = await findGameIdForSocket(normalizeJoinCode(route.joinCode));
  if (gameId === null) {
    addWideEventFields({ 'refusal.reason': UNKNOWN_GAME });
    return { statusCode: REFUSED };
  }
  await rememberConnection({ connectionId: route.connectionId, gameId });
  return { statusCode: ACCEPTED };
}

async function closeConnection(route: ClosingRoute): Promise<SocketReply> {
  await forgetConnection(route.connectionId);
  return { statusCode: ACCEPTED };
}

// @FollowsBlueprint service-websocket-events
export async function buildSocketReply(event: SocketEvent): Promise<SocketReply> {
  const route = selectSocketRoute(
    event.requestContext.connectionId,
    event.requestContext.routeKey,
    event.queryStringParameters,
  );
  addWideEventFields({ 'socket.decision': route.kind });
  if (isOpeningRoute(route)) return await openConnection(route);
  if (isClosingRoute(route)) return await closeConnection(route);
  return { statusCode: selectRouteStatus(route) };
}
