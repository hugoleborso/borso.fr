import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import type {
  LiveMessage,
  Reaction,
  SeatAbsence,
  TableSeat,
} from '@domain/views/live-message.types';
import { buildLogView } from '@domain/views/record-view.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { postToConnection } from './broadcast.adapter';
import { resolveConnectionPoster } from './connection-poster.setup';
import {
  countSpectators,
  listConnectedSeats,
  selectConnectionViewer,
  selectLeavingSeat,
  selectNextHost,
} from './presence.core';
import {
  closeConnection,
  findTableFacts,
  listOpenAbsences,
  listOpenConnections,
  moveHost,
  openAbsence,
  type SocketConnectionRow,
} from './realtime.repository';

export async function leaveConnection(connectionId: string, now: Date): Promise<string | null> {
  const closed = await closeConnection(connectionId, now);
  if (closed === null) return null;
  const [table, stillOpen] = await Promise.all([
    findTableFacts(closed.gameCode),
    listOpenConnections(closed.gameCode),
  ]);
  if (table === null) return closed.gameCode;
  const leavingSeat = selectLeavingSeat(table.status, closed.seatIndex, stillOpen);
  if (leavingSeat !== null) await openAbsence(closed.gameCode, leavingSeat, now);
  const heir = selectNextHost(table, closed.seatIndex, stillOpen);
  if (heir !== null) await moveHost(closed.gameCode, table.hostSeat, heir);
  return closed.gameCode;
}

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
      if (delivery.isGone) await leaveConnection(connection.connectionId, new Date());
    }),
  );
}

export interface TablePresence {
  readonly connectedSeats: readonly SeatIndex[];
  readonly absences: readonly SeatAbsence[];
}

export async function readPresenceOf(gameCode: string): Promise<TablePresence> {
  const [connections, absences] = await Promise.all([
    listOpenConnections(gameCode),
    listOpenAbsences(gameCode),
  ]);
  return {
    connectedSeats: listConnectedSeats(connections),
    absences: absences.map((absence) => ({
      seat: absence.seatIndex,
      since: absence.since.toISOString(),
    })),
  };
}

// @FollowsBlueprint service-orchestration
export async function broadcastGame(
  gameCode: string,
  state: GameState,
  records: readonly ActionRecord[],
): Promise<void> {
  const connections = await listOpenConnections(gameCode);
  const connectedSeats = listConnectedSeats(connections);
  await deliver(connections, (connection) => {
    const viewer = selectConnectionViewer(connection.seatIndex);
    return {
      kind: 'view',
      view: buildSeatView(state, viewer, connectedSeats),
      records: buildLogView(records, viewer),
    };
  });
}

export async function broadcastTable(gameCode: string, table: readonly TableSeat[]): Promise<void> {
  await deliver(await listOpenConnections(gameCode), () => ({ kind: 'table', table }));
}

export async function broadcastPresence(gameCode: string): Promise<void> {
  const [connections, presence, table] = await Promise.all([
    listOpenConnections(gameCode),
    readPresenceOf(gameCode),
    findTableFacts(gameCode),
  ]);
  if (table === null) return;
  const message: LiveMessage = {
    kind: 'presence',
    ...presence,
    hostSeat: table.hostSeat,
    spectatorCount: countSpectators(connections),
  };
  await deliver(connections, () => message);
}

export interface ReactionToPush {
  readonly from: SeatIndex | null;
  readonly reaction: Reaction;
  readonly target: SeatIndex | null;
}

export async function broadcastReaction(gameCode: string, sent: ReactionToPush): Promise<void> {
  const message: LiveMessage = { kind: 'reaction', ...sent };
  await deliver(await listOpenConnections(gameCode), () => message);
}

export async function broadcastRematch(gameCode: string, rematchCode: string): Promise<void> {
  const message: LiveMessage = { kind: 'rematch', code: rematchCode };
  await deliver(await listOpenConnections(gameCode), () => message);
}
