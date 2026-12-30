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
import type { DatabaseExecutor } from '../database/client';
import { type PlayedLog, readAbsence } from '../games/absence-reading.service';
import { postToConnection } from '@borso/shared/realtime/broadcast';
import { resolveConnectionPoster } from '@borso/shared/realtime/connection-poster';
import {
  countSpectators,
  listConnectedSeats,
  listUnconnectedAbsences,
  selectAbsentTakeover,
  selectConnectionViewer,
  selectLeavingSeat,
  selectNextHost,
  selectResumedSeat,
  selectReturningHost,
  type TableFacts,
} from './presence.core';
import {
  closeAbsences,
  closeConnection,
  type ConnectionToRemember,
  didRememberConnection,
  findTableFacts,
  lendRealtimeDatabase,
  listOpenAbsences,
  listOpenConnections,
  lockGame,
  lockSeat,
  moveHost,
  openAbsence,
  runRealtimeTransaction,
  type SocketConnectionRow,
} from './realtime.repository';
import { addWideEventFields, countInWideEvent } from '@borso/shared/observability/wide-event';

export async function leaveConnection(connectionId: string, now: Date): Promise<string | null> {
  return await runRealtimeTransaction(async (executor) => {
    const closed = await closeConnection(executor, connectionId, now);
    if (closed === null) return null;
    if (closed.seatIndex !== null) {
      await lockGame(executor, closed.gameCode);
      await lockSeat(executor, closed.gameCode, closed.seatIndex);
    }
    const table = await findTableFacts(executor, closed.gameCode);
    if (table === null) return closed.gameCode;
    const stillOpen = await listOpenConnections(executor, closed.gameCode);
    const leavingSeat = selectLeavingSeat(table.status, closed.seatIndex, stillOpen);
    if (leavingSeat !== null) await openAbsence(executor, closed.gameCode, leavingSeat, now);
    return closed.gameCode;
  });
}

async function selectHeir(
  executor: DatabaseExecutor,
  gameCode: string,
  table: TableFacts,
  takenOver: SeatIndex | null,
  resumed: SeatIndex,
): Promise<SeatIndex | null> {
  if (takenOver === null) return selectReturningHost(table, resumed);
  return selectNextHost(table, takenOver, await listOpenConnections(executor, gameCode));
}

async function didMoveHost(
  executor: DatabaseExecutor,
  gameCode: string,
  record: ActionRecord | undefined,
): Promise<boolean> {
  const takenOver = selectAbsentTakeover(record);
  const changedSeat = takenOver ?? selectResumedSeat(record);
  if (changedSeat === null) return false;
  const table = await findTableFacts(executor, gameCode);
  if (table === null) return false;
  const heir = await selectHeir(executor, gameCode, table, takenOver, changedSeat);
  if (heir === null) return false;
  addWideEventFields({ 'game.host_moved_to_seat': heir });
  await moveHost(executor, gameCode, table.hostSeat, heir);
  return true;
}

export interface HostHandover {
  readonly onApplied: (
    executor: DatabaseExecutor,
    applied: { readonly loaded: { readonly records: readonly ActionRecord[] } },
  ) => Promise<void>;
  readonly announce: () => Promise<void>;
}

export function watchHostHandover(
  gameCode: string,
  before?: (executor: DatabaseExecutor) => Promise<void>,
): HostHandover {
  const handovers: boolean[] = [];
  return {
    onApplied: async (executor, applied) => {
      await before?.(executor);
      handovers.push(await didMoveHost(executor, gameCode, applied.loaded.records.at(-1)));
    },
    announce: async () => {
      const hasMovedHost = handovers.includes(true);
      if (hasMovedHost) await broadcastPresence(gameCode);
    },
  };
}

export async function didEnterConnection(connection: ConnectionToRemember): Promise<boolean> {
  return await runRealtimeTransaction(async (executor) => {
    const isFirstEntry = await didRememberConnection(executor, connection);
    if (!isFirstEntry) return false;
    if (connection.seatIndex === null) return true;
    await lockSeat(executor, connection.gameCode, connection.seatIndex);
    await closeAbsences(
      executor,
      connection.gameCode,
      connection.seatIndex,
      connection.connectedAt,
    );
    return true;
  });
}

export async function endAbsences(
  executor: DatabaseExecutor,
  gameCode: string,
  seatIndex: SeatIndex,
  endedAt: Date,
): Promise<void> {
  await lockSeat(executor, gameCode, seatIndex);
  await closeAbsences(executor, gameCode, seatIndex, endedAt);
}

async function deliver(
  connections: readonly SocketConnectionRow[],
  messageFor: (connection: SocketConnectionRow) => LiveMessage,
): Promise<void> {
  countInWideEvent('broadcast.connections', connections.length);
  const poster = resolveConnectionPoster();
  if (poster === null) return;
  const emptiedGames = await Promise.all(
    connections.map(async (connection) => {
      const delivery = await postToConnection(
        poster,
        connection.connectionId,
        messageFor(connection),
      );
      return delivery.isGone ? await leaveConnection(connection.connectionId, new Date()) : null;
    }),
  );
  const emptiedGame = emptiedGames.find((gameCode) => gameCode !== null) ?? null;
  if (emptiedGame !== null) await broadcastPresence(emptiedGame);
}

export interface TablePresence {
  readonly connectedSeats: readonly SeatIndex[];
  readonly absences: readonly SeatAbsence[];
}

export async function readPresenceOf(gameCode: string): Promise<TablePresence> {
  const [connections, absences] = await Promise.all([
    listOpenConnections(lendRealtimeDatabase(), gameCode),
    listOpenAbsences(gameCode),
  ]);
  return {
    connectedSeats: listConnectedSeats(connections),
    absences: listUnconnectedAbsences(absences, connections),
  };
}

// @FollowsBlueprint service-orchestration
export async function broadcastGame(
  log: PlayedLog,
  state: GameState,
  fresh: readonly ActionRecord[],
): Promise<void> {
  const connections = await listOpenConnections(lendRealtimeDatabase(), log.code);
  const connectedSeats = listConnectedSeats(connections);
  addWideEventFields({ 'broadcast.connected_seats': connectedSeats.length });
  await deliver(connections, (connection) => {
    const viewer = selectConnectionViewer(connection.seatIndex);
    return {
      kind: 'view',
      view: buildSeatView(state, viewer, connectedSeats),
      records: buildLogView(fresh, viewer),
      absence: readAbsence(log, viewer),
    };
  });
}

export async function broadcastTable(gameCode: string, table: readonly TableSeat[]): Promise<void> {
  await deliver(await listOpenConnections(lendRealtimeDatabase(), gameCode), () => ({
    kind: 'table',
    table,
  }));
}

export async function broadcastPresence(gameCode: string): Promise<void> {
  const [connections, presence, table] = await Promise.all([
    listOpenConnections(lendRealtimeDatabase(), gameCode),
    readPresenceOf(gameCode),
    findTableFacts(lendRealtimeDatabase(), gameCode),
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
  await deliver(await listOpenConnections(lendRealtimeDatabase(), gameCode), () => message);
}

export async function broadcastGroup(gameCode: string, groupId: string): Promise<void> {
  const message: LiveMessage = { kind: 'group', groupId };
  await deliver(await listOpenConnections(lendRealtimeDatabase(), gameCode), () => message);
}

export async function broadcastRematch(
  gameCode: string,
  rematchCode: string | null,
): Promise<void> {
  const message: LiveMessage = { kind: 'rematch', code: rematchCode };
  await deliver(await listOpenConnections(lendRealtimeDatabase(), gameCode), () => message);
}
