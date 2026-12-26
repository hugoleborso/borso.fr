import type { MoveEvaluation } from '@/opponent/stockfish-analysis.core';
import type { Side } from '@/state/persistedState.utils';
import { replayMoves, selectSideOfPly } from './move-replay.core';
import type {
  EngineGrade,
  GameBlunder,
  GradedMove,
  PlayedGame,
  ReplayKind,
} from './played-game.types';

export const BLUNDER_DROP = 15;
export const LOST_BELOW_PERCENT = 20;
export const ACCEPTED_MOVE_MARGIN = 5;
const SCREENING_TOLERANCE = 5;
const PERCENT_ROUNDING = 10;
const NO_DROP_FROM_PERCENT = 0;
const NO_DROP_TO_PERCENT = 100;

interface Drop {
  before: number;
  after: number;
}

function isWorthComparing({ before, after }: Drop): boolean {
  return (
    before >= LOST_BELOW_PERCENT - SCREENING_TOLERANCE &&
    before - after >= BLUNDER_DROP - SCREENING_TOLERANCE
  );
}

export function roundPercent(percent: number): number {
  return Math.round(percent * PERCENT_ROUNDING) / PERCENT_ROUNDING;
}

export function listPositionFens(movesUci: readonly string[]): string[] {
  return Array.from({ length: movesUci.length + 1 }, (_unused, ply) =>
    replayMoves(movesUci.slice(0, ply)),
  );
}

// @FollowsBlueprint core-decision
export function listBlunderCandidates(
  readerPercents: readonly (number | null)[],
  readerSide: Side,
): number[] {
  return readerPercents
    .map((before, ply) => ({
      ply,
      before: before ?? NO_DROP_FROM_PERCENT,
      after: readerPercents[ply + 1] ?? NO_DROP_TO_PERCENT,
    }))
    .filter(({ ply, ...drop }) => selectSideOfPly(ply) === readerSide && isWorthComparing(drop))
    .map(({ ply }) => ply);
}

function isReplayKind(grade: EngineGrade | undefined): grade is ReplayKind {
  return grade === 'blunder' || grade === 'miss';
}

export function decideBlunder(
  game: Pick<PlayedGame, 'movesUci'>,
  ply: number,
  evaluations: readonly MoveEvaluation[],
  graded: GradedMove | undefined,
): GameBlunder | null {
  const playedUci = game.movesUci[ply];
  const played = evaluations.find((evaluation) => evaluation.moveUci === playedUci);
  const grade = graded?.grade;
  if (played === undefined || !isReplayKind(grade)) return null;
  const [best = played] = evaluations;
  const drop = { before: best.winningPercent, after: played.winningPercent };
  return {
    kind: grade,
    ply,
    fen: replayMoves(game.movesUci.slice(0, ply)),
    playedUci: played.moveUci,
    bestUci: best.moveUci,
    acceptedUci: evaluations
      .filter(({ winningPercent }) => drop.before - winningPercent <= ACCEPTED_MOVE_MARGIN)
      .map(({ moveUci }) => moveUci),
    winningPercentBefore: roundPercent(drop.before),
    winningPercentAfter: roundPercent(drop.after),
  };
}
