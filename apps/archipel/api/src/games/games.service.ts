import { buildReplayView } from '@domain/views/replay-view.core';
import type { ReplayView } from '@domain/views/replay-view.types';
import type { Viewer } from '@domain/views/seat-view.types';
import type { DatabaseExecutor } from '../database/client';
import {
  isConflictAbort,
  retryOnConflictAbort,
} from '@borso/shared/persistence/database/conflict-abort';
import { GameError } from '../helpers/errors/game-error.types';
import { addWideEventFields, countInWideEvent } from '@borso/shared/observability/wide-event';
import { reportGameFailure, tagGameScope } from '../helpers/observability/error-reporting.adapter';
import { findStall, type Presence, withScheduledDeadlines } from '../play/due-work.core';
import { broadcastGame, broadcastTable, readPresenceOf } from '../realtime/realtime.service';
import { type PlayedLog, readAbsence } from './absence-reading.service';
import {
  describeGameFacts,
  buildGameAnswer,
  buildTable,
  type GameAnswer,
  type LoadedGame,
  restoreState,
  type StoredGame,
} from './game-answer.core';
import {
  findGame,
  listRecords,
  listSeats,
  runInOneTransaction,
  type RevisionClaim,
  type SeatRow,
  didAppendRecord as appendRecordIfRevisionFree,
} from './games.repository';
import { findSeatByTokenHash } from './seat-token.repository';
import { normalizeJoinCode } from '@domain/join-code.core';
import { hashTokenHex } from '@borso/shared/crypto/token-hash';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.setup';

export const MAXIMUM_SEATS = 6;
const CONFLICT_RETRIES = MAXIMUM_SEATS - 1;

class ConflictRetriesExhaustedError extends Error {
  override readonly name = 'ConflictRetriesExhaustedError';
}

export async function retryGameWrite<Result>(write: () => Promise<Result>): Promise<Result> {
  let attempts = 0;
  try {
    return await retryOnConflictAbort(async () => {
      attempts += 1;
      return await write();
    }, CONFLICT_RETRIES);
  } catch (error) {
    if (!isConflictAbort(error)) throw error;
    addWideEventFields({ conflict_retries_exhausted: true });
    throw new ConflictRetriesExhaustedError(`A write still conflicted after ${attempts} attempts`, {
      cause: error,
    });
  } finally {
    countInWideEvent('conflict_retries', attempts - 1);
  }
}

// @FollowsBlueprint service-orchestration
export async function getGameOrRefuse(
  executor: DatabaseExecutor,
  code: string,
): Promise<StoredGame> {
  const game = await findGame(executor, normalizeJoinCode(code));
  if (game === null) throw new GameError('game-not-found');
  tagGameScope({ gameCode: game.code, revision: game.revision });
  addWideEventFields(describeGameFacts(game));
  return game;
}

export async function loadGame(executor: DatabaseExecutor, game: StoredGame): Promise<LoadedGame> {
  const records = await listRecords(executor, game.code);
  addWideEventFields({ 'game.records': records.length });
  return { game, records, state: restoreState(game, records) };
}

export async function findTokenSeat(
  executor: DatabaseExecutor,
  code: string,
  token: string | null,
): Promise<SeatRow | null> {
  if (token === null) return null;
  const seat = await findSeatByTokenHash(executor, code, hashTokenHex(token));
  addWideEventFields({ 'game.is_token_known': seat !== null, 'game.seat_index': seat?.seatIndex });
  return seat;
}

export function selectViewer(seat: SeatRow | null): Viewer {
  return seat === null ? { kind: 'spectator' } : { kind: 'seat', seat: seat.seatIndex };
}

export function reportStall(
  seen: LoadedGame,
  presence: Pick<Presence, 'connectedSeats' | 'absences'>,
  now: Date,
): void {
  const stall = findStall(seen.state, { ...presence, callerSeat: null }, seen.records, now);
  if (stall !== null) {
    addWideEventFields({ 'game.is_stalled': true });
    reportGameFailure(stall, { gameCode: seen.game.code, revision: seen.state.revision });
  }
}

export function describePlayedLog({ game, records }: LoadedGame): PlayedLog {
  return { code: game.code, settings: game.settings, records };
}

export async function describeGame(
  loaded: LoadedGame,
  viewer: Viewer,
  stallCheckAt: Date | null = null,
): Promise<GameAnswer> {
  const [seats, presence] = await Promise.all([
    runInOneTransaction(async (executor) => await listSeats(executor, loaded.game.code)),
    readPresenceOf(loaded.game.code),
  ]);
  if (stallCheckAt !== null) reportStall(loaded, presence, stallCheckAt);
  return buildGameAnswer({
    code: loaded.game.code,
    status: loaded.game.status,
    hostSeat: loaded.game.hostSeat,
    rematchCode: loaded.game.rematchCode,
    groupId: loaded.game.groupId,
    seats,
    state: withScheduledDeadlines(loaded.state, presence.absences, loaded.records),
    records: loaded.records,
    absence: readAbsence(describePlayedLog(loaded), viewer),
    viewer,
    connectedSeats: presence.connectedSeats,
  });
}

export async function publishLobby(loaded: LoadedGame): Promise<void> {
  const seats = await runInOneTransaction(
    async (executor) => await listSeats(executor, loaded.game.code),
  );
  await broadcastTable(loaded.game.code, buildTable(seats));
  await broadcastGame(describePlayedLog(loaded), loaded.state, []);
}

export async function readGame(code: string, token: string | null, now: Date): Promise<GameAnswer> {
  const read = await runInOneTransaction(async (executor) => {
    const game = await getGameOrRefuse(executor, code);
    const seat = await findTokenSeat(executor, game.code, token);
    return { seat, loaded: await loadGame(executor, game) };
  });
  return await describeGame(read.loaded, selectViewer(read.seat), now);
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
    addWideEventFields(describeGameFacts(game));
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
