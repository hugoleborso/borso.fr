import type { Action, Actor, Refusal } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Viewer } from '@domain/views/seat-view.types';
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
  retryGameWrite,
  describeGame,
  didAppendRecord,
  getGameOrRefuse,
  type LoadedGame,
  loadGame,
  readSeats,
  readTokenSeat,
  reportStall,
  runGameTransaction,
  selectViewer,
} from '../games/games.service';
import { GameError } from '../helpers/errors/game-error.types';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import {
  broadcastGame,
  endAbsences,
  readPresenceOf,
  watchHostHandover,
} from '../realtime/realtime.service';
import { type ChosenEntry, drawWithPick, resolveDueEntry } from './bot-driver.core';
import {
  MAXIMUM_DUE_RECORDS_PER_REQUEST,
  type Presence,
  selectDueWork,
  selectResumption,
  withScheduledDeadlines,
} from './due-work.core';
import { listRecordEvents } from './game-event.core';
import { resolvePickIndex } from './random-outcome.setup';
import { appendToLoaded, applyEntry, reuseLoaded, selectGameStatus } from './record-draft.core';

type ChooseEntries = (
  executor: DatabaseExecutor,
  loaded: LoadedGame,
) => Promise<readonly (() => ChosenEntry | null)[]>;

interface Commit {
  readonly seen: LoadedGame;
  readonly loaded: LoadedGame;
  readonly isApplied: boolean;
  readonly refusal: Refusal | null;
  readonly actor: Actor | null;
}

interface CommitContext {
  readonly revisionSeen: number;
  readonly now: Date;
  readonly previous?: LoadedGame;
  readonly onApplied?: (executor: DatabaseExecutor, committed: Commit) => Promise<void>;
}

const SERIALIZATION_FAILURE = '40001';

class RevisionTakenError extends Error {
  override readonly name = 'RevisionTakenError';
  readonly code = SERIALIZATION_FAILURE;
}

async function appendChosen(
  executor: DatabaseExecutor,
  loaded: LoadedGame,
  chosen: ChosenEntry,
  context: CommitContext,
): Promise<Commit> {
  const entryResult = applyEntry(loaded.state, chosen.actor, chosen.entry, {
    revisionSeen: context.revisionSeen,
    at: context.now.toISOString(),
    pick: resolvePickIndex(),
  });
  if (entryResult.kind === 'refused') {
    return { seen: loaded, loaded, isApplied: false, refusal: entryResult.refusal, actor: null };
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
    seen: loaded,
    loaded: appendToLoaded(loaded, entryResult.state, entryResult.record),
    isApplied: true,
    refusal: null,
    actor: chosen.actor,
  };
}

async function commitOnce(
  executor: DatabaseExecutor,
  code: string,
  choose: ChooseEntries,
  context: CommitContext,
): Promise<Commit> {
  const game = await getGameOrRefuse(executor, code);
  const loaded = reuseLoaded(context.previous ?? null, game) ?? (await loadGame(executor, game));
  let refusal: Refusal | null = null;
  for (const resolve of await choose(executor, loaded)) {
    const chosen = resolve();
    if (chosen !== null) {
      const committed = await appendChosen(executor, loaded, chosen, context);
      if (committed.isApplied) {
        await context.onApplied?.(executor, committed);
        return committed;
      }
      refusal ??= committed.refusal;
    }
  }
  return { seen: loaded, loaded, isApplied: false, refusal, actor: null };
}

function recordCommittedEvents({ game, records }: LoadedGame): void {
  const record = records.at(-1);
  if (record === undefined) return;
  for (const event of listRecordEvents(record, game.status, game.settings)) {
    recordProductEvent(event);
  }
}

async function broadcastCommitted(committed: Commit): Promise<void> {
  const { game, state, records } = committed.loaded;
  const presence = await readPresenceOf(game.code);
  await broadcastGame(
    game.code,
    withScheduledDeadlines(state, presence.absences, records.at(-1)?.at ?? null),
    records.slice(-1),
  );
}

// @FollowsBlueprint service-orchestration
async function commitEntry(
  code: string,
  choose: ChooseEntries,
  context: CommitContext,
): Promise<Commit> {
  const committed = await retryGameWrite(
    async () =>
      await runGameTransaction(
        async (executor) => await commitOnce(executor, code, choose, context),
      ),
  );
  if (committed.isApplied) {
    recordCommittedEvents(committed.loaded);
    await broadcastCommitted(committed);
  }
  return committed;
}

function chooseOne(chosen: ChosenEntry): ChooseEntries {
  return async () => await Promise.resolve([() => chosen]);
}

async function answerCommit(
  committed: Commit,
  viewer: Viewer,
): Promise<GameAnswer | RefusedAnswer> {
  return withRefusal(await describeGame(committed.loaded, viewer), committed.refusal);
}

const resumeIfTakenOver =
  (seat: SeatIndex): ChooseEntries =>
  async (_executor, loaded) => {
    const resumption = selectResumption(loaded.state, seat);
    return await Promise.resolve(
      resumption === null
        ? []
        : [(): ChosenEntry => ({ actor: { kind: 'clock' }, entry: resumption })],
    );
  };

const endAbsenceOfActingSeat =
  (code: string, seat: SeatIndex, now: Date) =>
  async (executor: DatabaseExecutor): Promise<void> => {
    await endAbsences(executor, code, seat, now);
  };

async function requireHumanSeat(code: string, token: string): Promise<SeatIndex> {
  const seat = await readTokenSeat(code, token);
  if (seat?.kind !== 'human') throw new GameError('not-a-player');
  return seat.seatIndex;
}

async function commitResumption(
  code: string,
  seat: SeatIndex,
  revisionSeen: number,
  now: Date,
): Promise<Commit> {
  const handover = watchHostHandover(code, endAbsenceOfActingSeat(code, seat, now));
  const { onApplied } = handover;
  const commit = await commitEntry(code, resumeIfTakenOver(seat), { revisionSeen, now, onApplied });
  await handover.announce();
  return commit;
}

export async function playAction(
  code: string,
  token: string,
  action: Action,
  revisionSeen: number,
  now: Date,
): Promise<GameAnswer | RefusedAnswer> {
  const seat = await requireHumanSeat(code, token);
  const resumed = await commitResumption(code, seat, revisionSeen, now);
  const onApplied = endAbsenceOfActingSeat(code, seat, now);
  const committed = await commitEntry(
    code,
    chooseOne({ actor: { kind: 'seat', seat }, entry: action }),
    { revisionSeen, now, previous: resumed.loaded, onApplied },
  );
  return await answerCommit(committed, { kind: 'seat', seat });
}

export async function resumeSeat(
  code: string,
  token: string,
  now: Date,
): Promise<GameAnswer | RefusedAnswer> {
  const seat = await requireHumanSeat(code, token);
  const committed = await commitResumption(code, seat, 0, now);
  return await answerCommit(committed, { kind: 'seat', seat });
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
      return [
        (): ChosenEntry => ({
          actor: { kind: 'seat', seat: seat.seatIndex },
          entry: { type: 'game-started', roster },
        }),
      ];
    },
    { revisionSeen: 0, now },
  );
  return await answerCommit(committed, selectViewer(seat));
}

const wakeDueWork =
  (presence: Presence, now: Date, isChainingBots: boolean): ChooseEntries =>
  async (_executor, loaded) =>
    await Promise.resolve(
      selectDueWork(loaded.state, {
        presence,
        lastRecordAt: loaded.records.at(-1)?.at ?? null,
        now,
        isChainingBots,
      }).map(
        (work) => () =>
          resolveDueEntry(
            loaded.state,
            work,
            presence.connectedSeats,
            drawWithPick(resolvePickIndex()),
          ),
      ),
    );

export async function advanceGame(
  code: string,
  token: string | null,
  revisionSeen: number,
  now: Date,
): Promise<GameAnswer> {
  const seat = token === null ? null : await readTokenSeat(code, token);
  const presence: Presence = {
    ...(await readPresenceOf(code)),
    callerSeat: seat?.seatIndex ?? null,
  };
  const handover = watchHostHandover(code);
  let committed = await commitEntry(code, wakeDueWork(presence, now, false), {
    revisionSeen,
    now,
    onApplied: handover.onApplied,
  });
  reportStall(committed.seen, presence, now);
  for (
    let appliedCount = 1;
    committed.isApplied && appliedCount < MAXIMUM_DUE_RECORDS_PER_REQUEST;
    appliedCount += 1
  ) {
    const isChainingBots = committed.actor?.kind === 'bot';
    committed = await commitEntry(code, wakeDueWork(presence, now, isChainingBots), {
      revisionSeen,
      now,
      previous: committed.loaded,
      onApplied: handover.onApplied,
    });
  }
  await handover.announce();
  return await describeGame(committed.loaded, selectViewer(seat));
}
