import { reduceAll } from '@domain/reduce.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildReplayView } from '@domain/views/replay-view.core';
import type { ReplayView } from '@domain/views/replay-view.types';
import type { Viewer } from '@domain/views/seat-view.types';
import type { DatabaseExecutor } from '../database/client';
import { GameError } from '../helpers/errors/game-error.types';
import { withScheduledDeadlines } from '../play/due-work.core';
import { broadcastGame, broadcastTable, readPresenceOf } from '../realtime/realtime.service';
import {
  buildGameAnswer,
  buildTable,
  type GameAnswer,
  type LoadedGame,
  type StoredGame,
} from './game-answer.core';
import {
  findGame,
  findSeatByTokenHash,
  listRecords,
  listSeats,
  runInOneTransaction,
  type RevisionClaim,
  type SeatRow,
  didAppendRecord as appendRecordIfRevisionFree,
} from './games.repository';
import { normalizeJoinCode } from '@domain/join-code.core';
import { hashPlayerToken } from './player-token.utils';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export const MAXIMUM_SEATS = 6;
export const CONFLICT_RETRIES = MAXIMUM_SEATS - 1;

// @FollowsBlueprint service-orchestration
export async function getGameOrRefuse(
  executor: DatabaseExecutor,
  code: string,
): Promise<StoredGame> {
  const game = await findGame(executor, normalizeJoinCode(code));
  if (game === null) throw new GameError('game-not-found');
  return game;
}

export async function loadGame(executor: DatabaseExecutor, game: StoredGame): Promise<LoadedGame> {
  const records = await listRecords(executor, game.code);
  return { game, records, state: reduceAll(createInitialState(game.settings), records) };
}

export async function findTokenSeat(
  executor: DatabaseExecutor,
  code: string,
  token: string | null,
): Promise<SeatRow | null> {
  if (token === null) return null;
  return await findSeatByTokenHash(executor, code, hashPlayerToken(token));
}

export function selectViewer(seat: SeatRow | null): Viewer {
  return seat === null ? { kind: 'spectator' } : { kind: 'seat', seat: seat.seatIndex };
}

export async function describeGame(loaded: LoadedGame, viewer: Viewer): Promise<GameAnswer> {
  const [seats, presence] = await Promise.all([
    runInOneTransaction(async (executor) => await listSeats(executor, loaded.game.code)),
    readPresenceOf(loaded.game.code),
  ]);
  return buildGameAnswer({
    code: loaded.game.code,
    status: loaded.game.status,
    hostSeat: loaded.game.hostSeat,
    rematchCode: loaded.game.rematchCode,
    seats,
    state: withScheduledDeadlines(
      loaded.state,
      presence.absences,
      loaded.records.at(-1)?.at ?? null,
    ),
    records: loaded.records,
    viewer,
    connectedSeats: presence.connectedSeats,
  });
}

export async function publishLobby(loaded: LoadedGame): Promise<void> {
  const seats = await runInOneTransaction(
    async (executor) => await listSeats(executor, loaded.game.code),
  );
  await broadcastTable(loaded.game.code, buildTable(seats));
  await broadcastGame(loaded.game.code, loaded.state, []);
}

export async function readGame(code: string, token: string | null): Promise<GameAnswer> {
  const read = await runInOneTransaction(async (executor) => {
    const game = await getGameOrRefuse(executor, code);
    const seat = await findTokenSeat(executor, game.code, token);
    return { seat, loaded: await loadGame(executor, game) };
  });
  return await describeGame(read.loaded, selectViewer(read.seat));
}

export interface ReplayAnswer {
  readonly code: string;
  readonly replay: ReplayView;
}

export async function readReplay(
  code: string,
  revision: number | undefined,
): Promise<ReplayAnswer> {
  const loaded = await runInOneTransaction(async (executor) => {
    const game = await getGameOrRefuse(executor, code);
    return await loadGame(executor, game);
  });
  if (loaded.game.status !== 'finished') throw new GameError('not-finished');
  const replay = buildReplayView(
    { code: loaded.game.code, settings: loaded.game.settings, records: loaded.records },
    Math.min(revision ?? loaded.state.revision, loaded.state.revision),
  );
  return { code: loaded.game.code, replay };
}

export interface SocketSubject {
  readonly code: string;
  readonly status: StoredGame['status'];
  readonly seatIndex: number | null;
}

export async function findSocketSubject(
  code: string,
  token: string | null,
): Promise<SocketSubject | null> {
  return await runInOneTransaction(async (executor) => {
    const game = await findGame(executor, normalizeJoinCode(code));
    if (game === null) return null;
    const seat = await findTokenSeat(executor, game.code, token);
    return { code: game.code, status: game.status, seatIndex: seat?.seatIndex ?? null };
  });
}

export { type LoadedGame } from './game-answer.core';

export async function runGameTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await runInOneTransaction(work);
}

export async function didAppendRecord(
  executor: DatabaseExecutor,
  claim: RevisionClaim,
): Promise<boolean> {
  return await appendRecordIfRevisionFree(executor, claim);
}

export async function readSeats(executor: DatabaseExecutor, code: string): Promise<SeatRow[]> {
  return await listSeats(executor, code);
}

export async function readTokenSeat(code: string, token: string): Promise<SeatRow | null> {
  return await runInOneTransaction(async (executor) => {
    const game = await getGameOrRefuse(executor, code);
    return await findTokenSeat(executor, game.code, token);
  });
}

export { identifySeatHolder } from '../accounts/accounts.service';
