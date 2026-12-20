import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import type { LiveMessage, TableSeat } from '@domain/views/live-message.types';
import { buildSeatView } from '@domain/views/seat-view.core';
import { postToConnection } from './broadcast.adapter';
import { resolveConnectionPoster } from './connection-poster.setup';
import { listConnectedSeats, selectConnectionViewer } from './presence.core';
import {
  closeConnection,
  listOpenAbsences,
  listOpenConnections,
  type SocketConnectionRow,
} from './realtime.repository';

async function deliver(
  connections: readonly SocketConnectionRow[],
  messageFor: (connection: SocketConnectionRow) => LiveMessage,
): Promise<void> {
  const poster = resolveConnectionPoster();
  if (poster === null) return;
  await Promise.all(
    connections.map(async (connection) => {
      const delivery = await postToConnection(
        poster,
        connection.connectionId,
        messageFor(connection),
      );
      if (delivery.isGone) await closeConnection(connection.connectionId, new Date());
    }),
  );
}

export async function listConnectedSeatsOf(gameCode: string): Promise<SeatIndex[]> {
  return listConnectedSeats(await listOpenConnections(gameCode));
}

// @FollowsBlueprint service-orchestration
export async function broadcastGame(gameCode: string, state: GameState): Promise<void> {
  const connections = await listOpenConnections(gameCode);
  const connectedSeats = listConnectedSeats(connections);
  await deliver(connections, (connection) => ({
    kind: 'view',
    view: buildSeatView(state, selectConnectionViewer(connection.seatIndex), connectedSeats),
  }));
}

export async function broadcastTable(gameCode: string, table: readonly TableSeat[]): Promise<void> {
  await deliver(await listOpenConnections(gameCode), () => ({ kind: 'table', table }));
}

export async function broadcastPresence(gameCode: string): Promise<void> {
  const [connections, absences] = await Promise.all([
    listOpenConnections(gameCode),
    listOpenAbsences(gameCode),
  ]);
  const message: LiveMessage = {
    kind: 'presence',
    connectedSeats: listConnectedSeats(connections),
    absences: absences.map((absence) => ({
      seat: absence.seatIndex,
      since: absence.since.toISOString(),
    })),
  };
  await deliver(connections, () => message);
}
