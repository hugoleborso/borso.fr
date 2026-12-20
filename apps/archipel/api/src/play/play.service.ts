import type { Action, Actor, Refusal, ServerEvent } from '@domain/action.types';
import type { Viewer } from '@domain/views/seat-view.types';
import { retryOnConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import type { DatabaseExecutor } from '../database/client';
export { selectAnswerStatus } from '../games/game-answer.core';
export { refuseInvalidInput } from '../games/games.service';

import {
  buildRoster,
  buildTable,
  type GameAnswer,
  type RefusedAnswer,
  withRefusal,
} from '../games/game-answer.core';
import {
  CONFLICT_RETRIES,
  describeGame,
  didAppendRecord,
  getGameOrRefuse,
  type LoadedGame,
  loadGame,
  readSeats,
  readTokenSeat,
  runGameTransaction,
  selectViewer,
} from '../games/games.service';
import { GameError } from '../helpers/errors/game-error.types';
import { broadcastGame } from '../realtime/realtime.service';
import { MAXIMUM_DUE_RECORDS_PER_REQUEST, selectDueEvent } from './due-work.core';
import { resolvePickIndex } from './random-outcome.setup';
import { appendToLoaded, applyEntry, selectGameStatus } from './record-draft.core';

interface ChosenEntry {
  readonly actor: Actor;
  readonly entry: Action | ServerEvent;
}

type ChooseEntry = (executor: DatabaseExecutor, loaded: LoadedGame) => Promise<ChosenEntry | null>;

interface Commit {
  readonly loaded: LoadedGame;
  readonly isApplied: boolean;
  readonly refusal: Refusal | null;
}

const SERIALIZATION_FAILURE = '40001';

class RevisionTakenError extends Error {
  override readonly name = 'RevisionTakenError';
  readonly code = SERIALIZATION_FAILURE;
}

async function commitOnce(
  executor: DatabaseExecutor,
  code: string,
  choose: ChooseEntry,
  context: { readonly revisionSeen: number; readonly now: Date },
): Promise<Commit> {
  const loaded = await loadGame(executor, await getGameOrRefuse(executor, code));
  const chosen = await choose(executor, loaded);
  if (chosen === null) return { loaded, isApplied: false, refusal: null };
  const entryResult = applyEntry(loaded.state, chosen.actor, chosen.entry, {
    revisionSeen: context.revisionSeen,
    at: context.now.toISOString(),
    pick: resolvePickIndex(),
  });
  if (entryResult.kind === 'refused') {
    return { loaded, isApplied: false, refusal: entryResult.refusal };
  }
  const status = selectGameStatus(entryResult.state);
  const isAppended = await didAppendRecord(executor, {
    code: loaded.game.code,
    from: loaded.state.revision,
    status,
    snapshot: JSON.stringify(entryResult.state),
    finishedAt: status === 'finished' ? context.now : null,
    record: entryResult.record,
  });
  if (!isAppended) throw new RevisionTakenError(`Revision ${loaded.state.revision} was taken`);
  return {
    loaded: appendToLoaded(loaded, entryResult.state, entryResult.record),
    isApplied: true,
    refusal: null,
  };
}

// @FollowsBlueprint service-orchestration
async function commitEntry(
  code: string,
  choose: ChooseEntry,
  context: { readonly revisionSeen: number; readonly now: Date },
): Promise<Commit> {
  const committed = await retryOnConflictAbort(
    async () =>
      await runGameTransaction(
        async (executor) => await commitOnce(executor, code, choose, context),
      ),
    CONFLICT_RETRIES,
  );
  if (committed.isApplied) await broadcastGame(committed.loaded.game.code, committed.loaded.state);
  return committed;
}

async function answerCommit(
  committed: Commit,
  viewer: Viewer,
): Promise<GameAnswer | RefusedAnswer> {
  return withRefusal(await describeGame(committed.loaded, viewer), committed.refusal);
}

export async function playAction(
  code: string,
  token: string,
  action: Action,
  revisionSeen: number,
  now: Date,
): Promise<GameAnswer | RefusedAnswer> {
  const seat = await readTokenSeat(code, token);
  if (seat?.kind !== 'human') throw new GameError('not-a-player');
  const committed = await commitEntry(
    code,
    async () =>
      await Promise.resolve({ actor: { kind: 'seat', seat: seat.seatIndex }, entry: action }),
    { revisionSeen, now },
  );
  return await answerCommit(committed, selectViewer(seat));
}

export async function startGame(
  code: string,
  token: string,
  now: Date,
): Promise<GameAnswer | RefusedAnswer> {
  const seat = await readTokenSeat(code, token);
  if (seat === null) throw new GameError('not-a-player');
  const committed = await commitEntry(
    code,
    async (executor, loaded) => {
      if (seat.seatIndex !== loaded.game.hostSeat) throw new GameError('not-host');
      const roster = buildRoster(
        buildTable(await readSeats(executor, loaded.game.code)),
        loaded.game.settings.seatCount,
      );
      return {
        actor: { kind: 'seat', seat: seat.seatIndex },
        entry: { type: 'game-started', roster },
      };
    },
    { revisionSeen: 0, now },
  );
  return await answerCommit(committed, selectViewer(seat));
}

const wakeDueWork =
  (now: Date): ChooseEntry =>
  async (_executor, loaded) => {
    const event = selectDueEvent(loaded.state, now);
    return await Promise.resolve(
      event === null ? null : { actor: { kind: 'clock' }, entry: event },
    );
  };

export async function advanceGame(
  code: string,
  token: string | null,
  revisionSeen: number,
  now: Date,
): Promise<GameAnswer> {
  const seat = token === null ? null : await readTokenSeat(code, token);
  let committed = await commitEntry(code, wakeDueWork(now), { revisionSeen, now });
  for (
    let appliedCount = 1;
    committed.isApplied && appliedCount < MAXIMUM_DUE_RECORDS_PER_REQUEST;
    appliedCount += 1
  ) {
    committed = await commitEntry(code, wakeDueWork(now), { revisionSeen, now });
  }
  return await describeGame(committed.loaded, selectViewer(seat));
}
