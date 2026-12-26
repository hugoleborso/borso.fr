import { deriveCalendarDay } from '@domain/calendar-day.core';
import type { CardId, ReviewOutcome } from '@domain/review-event.core';
import { isExpectedMove } from '@/decks/card.core';
import type { LineMove } from '@/decks/line-moves.core';
import { STARTING_FEN } from '@/decks/line-stepper.utils';
import { uciFromSquare, uciToSquare } from '@/openings/uciSquare.utils';
import { selectFenAfterMove } from '@/training/training-line.utils';
import { type LineRef, recordFinishedLine } from './line-progress.core';
import { buildPreparedLineRef, type PreparedLine } from './prepared-line.core';
import type { ReviewMachineOptions } from './review-machine.utils';

export type LinePassMode = 'guided' | 'memory';

export type LinePassPhase =
  | 'idle'
  | 'opponent-moving'
  | 'asking'
  | 'wrong-shown'
  | 'correcting'
  | 'pausing'
  | 'line-ended'
  | 'completed';

export interface LinePass {
  mode: LinePassMode;
  ply: number;
  missedPlies: readonly number[];
  returningPlies: readonly number[];
  isReturning: boolean;
}

export interface CurrentLine {
  prepared: PreparedLine;
  pass: LinePass;
}

export interface AskedMove extends CurrentLine {
  move: LineMove;
}

export interface LinePassSnapshot {
  phase: LinePassPhase;
  current: CurrentLine | null;
  asked: AskedMove | null;
  fen: string;
  shownWrongMoveUci: string | null;
  isLastLine: boolean;
  answeredCount: number;
  recalledCount: number;
  finishedLines: readonly LineRef[];
}

export interface LinePassStart {
  lines: readonly PreparedLine[];
  cardIdsToStore: ReadonlySet<CardId>;
  onCompleted: () => void;
}

export type LineMoveResult = 'played' | 'refused';

export interface LinePassMachine {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => LinePassSnapshot;
  start: (session: LinePassStart) => void;
  playMove: (uci: string) => LineMoveResult;
  showMove: () => void;
  advance: () => void;
  leave: () => void;
}

export const OPPONENT_MOVE_DELAY_MILLISECONDS = 450;
export const WRONG_MOVE_SHOWN_MILLISECONDS = 1000;
export const PASS_PAUSE_MILLISECONDS = 900;

const INITIAL_SNAPSHOT: LinePassSnapshot = {
  phase: 'idle',
  current: null,
  asked: null,
  fen: STARTING_FEN,
  shownWrongMoveUci: null,
  isLastLine: true,
  answeredCount: 0,
  recalledCount: 0,
  finishedLines: [],
};

interface LineRun {
  queue: PreparedLine[];
  cardIdsToStore: Set<CardId>;
  completionCallbacks: readonly (() => void)[];
}

const NO_RUN: LineRun = {
  queue: [],
  cardIdsToStore: new Set(),
  completionCallbacks: [],
};

function buildPass(mode: LinePassMode): LinePass {
  return {
    mode,
    ply: 0,
    missedPlies: [],
    returningPlies: [],
    isReturning: false,
  };
}

function isSameSquares(expectedUci: string, uci: string): boolean {
  return (
    uciFromSquare(expectedUci) === uciFromSquare(uci) &&
    uciToSquare(expectedUci) === uciToSquare(uci)
  );
}

function isMemoryQuestion(asked: AskedMove, phase: LinePassPhase): boolean {
  return asked.pass.mode === 'memory' && phase === 'asking';
}

export function listReaderMoves({ deck, moves }: PreparedLine): LineMove[] {
  return moves.filter((move) => move.mover === deck.side);
}

// @FollowsBlueprint state-machine-module
export function createLinePassMachine(options: ReviewMachineOptions): LinePassMachine {
  let run: LineRun = NO_RUN;
  let snapshot: LinePassSnapshot = INITIAL_SNAPSHOT;
  const listeners = new Set<() => void>();

  function publish(change: Partial<LinePassSnapshot>): void {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }

  function schedule(callback: () => void, delayMilliseconds: number): void {
    const scheduledSnapshot = snapshot;
    options.scheduleTimeout(() => {
      if (snapshot === scheduledSnapshot) callback();
    }, delayMilliseconds);
  }

  function beginPass(prepared: PreparedLine, mode: LinePassMode): void {
    goToPly({ prepared, pass: buildPass(mode) }, 0);
  }

  function goToPly({ prepared, pass }: CurrentLine, ply: number): void {
    const current = { prepared, pass: { ...pass, ply } };
    const move = prepared.moves[ply];
    if (move === undefined) {
      endPass(current);
      return;
    }
    const isReaderMove = move.mover === prepared.deck.side;
    publish({
      phase: isReaderMove ? 'asking' : 'opponent-moving',
      current,
      asked: isReaderMove ? { ...current, move } : null,
      fen: move.fenBefore,
      isLastLine: run.queue.length === 0,
    });
    if (isReaderMove) return;
    schedule(() => {
      goToPly(current, ply + 1);
    }, OPPONENT_MOVE_DELAY_MILLISECONDS);
  }

  function pauseBefore(current: CurrentLine, callback: () => void): void {
    publish({
      phase: 'pausing',
      current,
      asked: null,
      fen: current.prepared.moves[current.pass.ply - 1]?.fen ?? snapshot.fen,
    });
    schedule(callback, PASS_PAUSE_MILLISECONDS);
  }

  function endPass(current: CurrentLine): void {
    const { prepared, pass } = current;
    if (pass.mode === 'guided') {
      pauseBefore(current, () => {
        beginPass(prepared, 'memory');
      });
      return;
    }
    if (!prepared.isLearned) {
      options.recordProductEvent({ name: 'line_learned', deckId: prepared.deck.id });
    }
    askNextReturn({ prepared, pass: { ...pass, returningPlies: pass.missedPlies } });
  }

  function askNextReturn(current: CurrentLine): void {
    const { prepared, pass } = current;
    const [ply, ...returningPlies] = pass.returningPlies;
    if (ply === undefined) {
      endLine(current);
      return;
    }
    pauseBefore(current, () => {
      const returningPass = { ...pass, returningPlies, isReturning: true };
      goToPly({ prepared, pass: returningPass }, Math.max(0, ply - 1));
    });
  }

  function endLine({ prepared, pass }: CurrentLine): void {
    const readerMoveCount = listReaderMoves(prepared).length;
    publish({
      phase: 'line-ended',
      current: { prepared, pass: { ...pass, ply: prepared.moves.length } },
      asked: null,
      fen: prepared.moves.at(-1)?.fen ?? STARTING_FEN,
      answeredCount: snapshot.answeredCount + readerMoveCount,
      recalledCount: snapshot.recalledCount + readerMoveCount - pass.missedPlies.length,
      finishedLines: recordFinishedLine(snapshot.finishedLines, buildPreparedLineRef(prepared)),
    });
  }

  function storeAnswer(cardId: CardId, outcome: ReviewOutcome): void {
    run.cardIdsToStore.delete(cardId);
    const reviewedAt = options.readNow();
    options.storeReviewEvent({
      id: options.buildEventId(),
      cardId,
      outcome,
      reviewedAt: reviewedAt.toISOString(),
      calendarDay: deriveCalendarDay(reviewedAt, options.readUtcOffsetMinutes()),
      deviceId: options.readDeviceId(),
      receivedAt: null,
    });
    options.recordProductEvent({ name: 'card_reviewed', cardKind: 'move', outcome });
  }

  function miss({ prepared, pass, move }: AskedMove): AskedMove {
    if (move.cardId !== null) storeAnswer(move.cardId, 'missed');
    const missedPass = pass.isReturning
      ? { ...pass, returningPlies: [...pass.returningPlies, move.plyIndex] }
      : { ...pass, missedPlies: [...pass.missedPlies, move.plyIndex] };
    return { prepared, pass: missedPass, move };
  }

  function correct(missed: AskedMove): void {
    publish({
      phase: 'correcting',
      current: missed,
      asked: missed,
      fen: missed.move.fenBefore,
      shownWrongMoveUci: null,
    });
  }

  function missOnWrongMove(question: AskedMove, wrongMoveUci: string): void {
    const missed = miss(question);
    publish({
      phase: 'wrong-shown',
      current: missed,
      asked: null,
      fen: selectFenAfterMove(missed.move.fenBefore, wrongMoveUci),
      shownWrongMoveUci: wrongMoveUci,
    });
    schedule(() => {
      correct(missed);
    }, WRONG_MOVE_SHOWN_MILLISECONDS);
  }

  function recall({ pass, move }: AskedMove): void {
    if (move.cardId === null) return;
    if (pass.isReturning) options.storeReturnFind(move.cardId);
    else if (run.cardIdsToStore.has(move.cardId)) storeAnswer(move.cardId, 'recalled');
  }

  function goOn({ prepared, pass, move }: AskedMove): void {
    const nextPly = move.plyIndex + 1;
    if (pass.isReturning) askNextReturn({ prepared, pass: { ...pass, ply: nextPly } });
    else goToPly({ prepared, pass }, nextPly);
  }

  function playMove(uci: string): LineMoveResult {
    const { asked, phase } = snapshot;
    if (asked === null) return 'refused';
    const isQuestion = isMemoryQuestion(asked, phase);
    if (isExpectedMove(asked.move.uci, uci)) {
      if (isQuestion) recall(asked);
      goOn(asked);
      return 'played';
    }
    if (!isQuestion || isSameSquares(asked.move.uci, uci)) return 'refused';
    missOnWrongMove(asked, uci);
    return 'played';
  }

  function showMove(): void {
    const { asked, phase } = snapshot;
    if (asked === null) return;
    if (isMemoryQuestion(asked, phase)) correct(miss(asked));
  }

  function playNextLine(): void {
    const next = run.queue.shift();
    if (next !== undefined) {
      beginPass(next, next.isLearned ? 'memory' : 'guided');
      return;
    }
    publish({ phase: 'completed', current: null });
    for (const callback of run.completionCallbacks) callback();
  }

  function advance(): void {
    if (snapshot.phase === 'line-ended') playNextLine();
  }

  function start({ lines, cardIdsToStore, onCompleted }: LinePassStart): void {
    run = {
      queue: [...lines],
      cardIdsToStore: new Set(cardIdsToStore),
      completionCallbacks: [onCompleted],
    };
    snapshot = { ...INITIAL_SNAPSHOT, finishedLines: snapshot.finishedLines };
    playNextLine();
  }

  function leave(): void {
    publish({ ...INITIAL_SNAPSHOT, finishedLines: snapshot.finishedLines });
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    start,
    playMove,
    showMove,
    advance,
    leave,
  };
}
