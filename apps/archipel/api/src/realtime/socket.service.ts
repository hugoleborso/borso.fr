import { findSocketSubject, readGameStatus } from '../games/games.service';
import { selectLeavingSeat } from './presence.core';
import {
  closeAbsences,
  closeConnection,
  listOpenConnections,
  openAbsence,
  rememberConnection,
} from './realtime.repository';
import { broadcastPresence } from './realtime.service';
import {
  type ClosingRoute,
  isClosingRoute,
  isOpeningRoute,
  type OpeningRoute,
  selectRouteStatus,
  selectSocketRoute,
} from './socket-route.core';

const ACCEPTED = 200;
const REFUSED = 400;

export interface SocketEvent {
  readonly requestContext: { readonly connectionId?: string; readonly routeKey?: string };
  readonly queryStringParameters?: Record<string, string | undefined> | null;
}

export interface SocketReply {
  readonly statusCode: number;
}

export async function openConnection(route: OpeningRoute, now: Date): Promise<SocketReply> {
  const subject = await findSocketSubject(route.joinCode, route.token);
  if (subject === null) return { statusCode: REFUSED };
  await rememberConnection({
    connectionId: route.connectionId,
    gameCode: subject.code,
    seatIndex: subject.seatIndex,
    connectedAt: now,
  });
  if (subject.seatIndex !== null) await closeAbsences(subject.code, subject.seatIndex, now);
  await broadcastPresence(subject.code);
  return { statusCode: ACCEPTED };
}

export async function closeOpenConnection(route: ClosingRoute, now: Date): Promise<SocketReply> {
  const closed = await closeConnection(route.connectionId, now);
  if (closed === null) return { statusCode: ACCEPTED };
  const [status, stillOpen] = await Promise.all([
    readGameStatus(closed.gameCode),
    listOpenConnections(closed.gameCode),
  ]);
  const leavingSeat = selectLeavingSeat(status, closed.seatIndex, stillOpen);
  if (leavingSeat !== null) await openAbsence(closed.gameCode, leavingSeat, now);
  await broadcastPresence(closed.gameCode);
  return { statusCode: ACCEPTED };
}

// @FollowsBlueprint service-websocket-events
export async function buildSocketReply(event: SocketEvent): Promise<SocketReply> {
  const route = selectSocketRoute(
    event.requestContext.connectionId,
    event.requestContext.routeKey,
    event.queryStringParameters,
  );
  if (isOpeningRoute(route)) return await openConnection(route, new Date());
  if (isClosingRoute(route)) return await closeOpenConnection(route, new Date());
  return { statusCode: selectRouteStatus(route) };
}
