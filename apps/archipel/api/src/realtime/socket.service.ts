import { findSocketSubject } from '../games/games.service';
import { broadcastPresence, didEnterConnection, leaveConnection } from './realtime.service';
import {
  type AdmittingRoute,
  type ClosingRoute,
  type EnteringRoute,
  isAdmittingRoute,
  isClosingRoute,
  isEnteringRoute,
  selectRouteStatus,
  selectSocketRoute,
  type SocketEvent,
} from './socket-route.core';

const ACCEPTED = 200;
const REFUSED = 400;

export interface SocketReply {
  readonly statusCode: number;
}

async function admitConnection(route: AdmittingRoute): Promise<SocketReply> {
  const subject = await findSocketSubject(route.joinCode, route.token);
  return { statusCode: subject === null ? REFUSED : ACCEPTED };
}

async function openConnection(route: EnteringRoute, now: Date): Promise<SocketReply> {
  const subject = await findSocketSubject(route.joinCode, route.token);
  if (subject === null) return { statusCode: REFUSED };
  const hasEntered = await didEnterConnection({
    connectionId: route.connectionId,
    gameCode: subject.code,
    seatIndex: subject.seatIndex,
    connectedAt: now,
  });
  if (hasEntered) await broadcastPresence(subject.code);
  return { statusCode: ACCEPTED };
}

async function closeOpenConnection(route: ClosingRoute, now: Date): Promise<SocketReply> {
  const gameCode = await leaveConnection(route.connectionId, now);
  if (gameCode !== null) await broadcastPresence(gameCode);
  return { statusCode: ACCEPTED };
}

// @FollowsBlueprint service-websocket-events
export async function buildSocketReply(event: SocketEvent): Promise<SocketReply> {
  const route = selectSocketRoute(event);
  if (isAdmittingRoute(route)) return await admitConnection(route);
  if (isEnteringRoute(route)) return await openConnection(route, new Date());
  if (isClosingRoute(route)) return await closeOpenConnection(route, new Date());
  return { statusCode: selectRouteStatus(route) };
}
