import { Chess } from 'chess.js';
import type { MoveEvaluation } from '@/opponent/stockfish-analysis.core';
import type { Side } from '@/state/persistedState.utils';
import {
  BLUNDER_DROP,
  decideBlunder,
  listBlunderCandidates,
  LOST_BELOW_PERCENT,
  roundPercent,
} from './blunder.core';
import { replayMoves, selectSideOfPly } from './move-replay.core';
import { isPieceSacrificed } from './piece-sacrifice.core';
import type { EngineGrade, GameBlunder, GradedMove, PlayedGame } from './played-game.types';

const EXCELLENT_LOSS = 2;
const GOOD_LOSS = 5;
const INACCURACY_LOSS = 10;
const OPPONENT_ERROR_LOSS = 10;
const MISS_MARGIN = 5;
const ONLY_GOOD_MOVE_GAP = 10;
const WON_FROM_PERCENT = 80;
const NOT_WORSE_FROM_PERCENT = 50;
const FULL_PERCENT = 100;

export interface MoveReading {
  before: number;
  after: number;
  isBest: boolean;
  bestOtherMove: number | null;
}

const OTHER_SIDE: Readonly<Record<Side, Side>> = { white: 'black', black: 'white' };

const UNREAD_POSITION: ScreenedPosition = { readerPercent: null, bestUci: null };

const UNREAD_MOVE: MoveReading = {
  before: FULL_PERCENT,
  after: FULL_PERCENT,
  isBest: false,
  bestOtherMove: FULL_PERCENT,
};

export interface ScreenedPosition {
  readerPercent: number | null;
  bestUci: string | null;
}

export interface BestOtherMove {
  moveUci: string;
  winningPercent: number | null;
}

export interface GameReadings {
  game: Pick<PlayedGame, 'movesUci' | 'readerSide'>;
  screened: readonly ScreenedPosition[];
  evaluationsByPly: ReadonlyMap<number, readonly MoveEvaluation[]>;
  bestOtherMoveByPly: ReadonlyMap<number, BestOtherMove>;
  confirmationsByPly: ReadonlyMap<number, readonly MoveEvaluation[]>;
}

export interface MoveComparison {
  ply: number;
  movesUci: string[];
}

export interface GradedGame {
  blunders: GameBlunder[];
  grades: GradedMove[];
}

export function listOtherMoves(fen: string, uci: string | undefined): string[] {
  return new Chess(fen)
    .moves({ verbose: true })
    .map((move) => move.lan)
    .filter((moveUci) => moveUci !== uci);
}

export function readComparedMove(
  evaluations: readonly MoveEvaluation[],
  playedUci: string,
  bestOfAllOthers: number | null,
): MoveReading | null {
  const played = evaluations.find(({ moveUci }) => moveUci === playedUci);
  if (played === undefined) return null;
  const after = played.winningPercent;
  const others = evaluations.filter((evaluation) => evaluation !== played);
  if (others.length === 0) {
    return { before: after, after, isBest: true, bestOtherMove: bestOfAllOthers };
  }
  const bestCompared = Math.max(...others.map(({ winningPercent }) => winningPercent));
  const bestOther = Math.max(bestCompared, bestOfAllOthers ?? 0);
  return {
    before: Math.max(after, bestOther),
    after,
    isBest: after >= bestOther,
    bestOtherMove: bestOfAllOthers ?? bestCompared,
  };
}

export function readScreenedMove(
  { movesUci, readerSide }: GameReadings['game'],
  screened: readonly ScreenedPosition[],
  ply: number,
  bestOtherMove: number | null,
): MoveReading {
  const { readerPercent: readerBefore, bestUci } = screened[ply] ?? UNREAD_POSITION;
  const { readerPercent: readerAfter } = screened[ply + 1] ?? UNREAD_POSITION;
  if (readerBefore === null || readerAfter === null) return UNREAD_MOVE;
  const isReader = selectSideOfPly(ply) === readerSide;
  const before = isReader ? readerBefore : FULL_PERCENT - readerBefore;
  const after = isReader ? readerAfter : FULL_PERCENT - readerAfter;
  const isBest = bestUci === movesUci[ply];
  return { before, after, isBest, bestOtherMove: isBest ? bestOtherMove : before };
}

export function listComparisons(
  { movesUci, readerSide }: GameReadings['game'],
  screened: readonly ScreenedPosition[],
  bookPlies: number,
): MoveComparison[] {
  const readerPercents = screened.map(({ readerPercent }) => readerPercent);
  const opponentPercents = readerPercents.map((percent) =>
    percent === null ? null : FULL_PERCENT - percent,
  );
  const bestMovesUci = screened.map(({ bestUci }) => bestUci);
  const readerMoves = listBlunderCandidates(readerPercents, readerSide)
    .filter((ply) => ply >= bookPlies)
    .map((ply) => ({ ply, movesUci: [] }));
  const opponentMoves = listBlunderCandidates(opponentPercents, OTHER_SIDE[readerSide]).map(
    (ply) => ({ ply, movesUci: [...new Set([bestMovesUci[ply], movesUci[ply]].map(String))] }),
  );
  return [...readerMoves, ...opponentMoves];
}

export function listSharpPlies(
  game: GameReadings['game'],
  screened: readonly ScreenedPosition[],
  bookPlies: number,
): number[] {
  return [...game.movesUci.keys()].filter((ply) => {
    const { isBest, before } = readScreenedMove(game, screened, ply, null);
    return ply >= bookPlies && isBest && before >= ONLY_GOOD_MOVE_GAP;
  });
}

export function listPliesToReadFurther(
  { movesUci }: GameReadings['game'],
  comparisons: readonly MoveComparison[],
  evaluationsByPly: GameReadings['evaluationsByPly'],
  bookPlies: number,
): number[] {
  return comparisons
    .filter(({ ply, movesUci: comparedUci }) => ply >= bookPlies && comparedUci.length > 0)
    .map(({ ply }) => ply)
    .filter((ply) => {
      const evaluations = evaluationsByPly.get(ply);
      if (evaluations === undefined) return false;
      const reading = readComparedMove(evaluations, String(movesUci[ply]), null);
      return reading !== null && measureLoss(reading) <= EXCELLENT_LOSS;
    });
}

function measureLoss({ before, after, isBest }: MoveReading): number {
  return isBest ? 0 : Math.max(0, before - after);
}

function readChancesBeforeError(opponentMove: MoveReading | undefined): number {
  const isError = opponentMove !== undefined && measureLoss(opponentMove) >= OPPONENT_ERROR_LOSS;
  return isError ? FULL_PERCENT - opponentMove.before : Number.POSITIVE_INFINITY;
}

function gradeBigLoss(
  { before, after }: MoveReading,
  opponentMove: MoveReading | undefined,
): EngineGrade {
  if (before < LOST_BELOW_PERCENT) return 'mistake';
  return after >= readChancesBeforeError(opponentMove) - MISS_MARGIN ? 'miss' : 'blunder';
}

function isOnlyGoodMove({ before, isBest, bestOtherMove }: Omit<MoveReading, 'after'>): boolean {
  return isBest && bestOtherMove !== null && before - bestOtherMove >= ONLY_GOOD_MOVE_GAP;
}

function gradeSmallLoss(
  { before, isBest, bestOtherMove }: MoveReading,
  loss: number,
  isSacrifice: () => boolean,
): EngineGrade {
  if (loss > GOOD_LOSS) return 'inaccuracy';
  if (loss > EXCELLENT_LOSS) return 'good';
  const isSharp =
    bestOtherMove !== null &&
    bestOtherMove < WON_FROM_PERCENT &&
    before - loss >= NOT_WORSE_FROM_PERCENT;
  if (isSharp && isSacrifice()) return 'brilliant';
  if (!isBest) return 'excellent';
  return isOnlyGoodMove({ before, isBest, bestOtherMove }) ? 'great' : 'best';
}

// @FollowsBlueprint core-decision
export function gradeMove(
  reading: MoveReading,
  opponentMove: MoveReading | undefined,
  isSacrifice: () => boolean,
): GradedMove {
  const loss = measureLoss(reading);
  const roundedLoss = roundPercent(loss);
  if (loss >= BLUNDER_DROP)
    return { grade: gradeBigLoss(reading, opponentMove), loss: roundedLoss };
  if (loss > INACCURACY_LOSS) return { grade: 'mistake', loss: roundedLoss };
  return { grade: gradeSmallLoss(reading, loss, isSacrifice), loss: roundedLoss };
}

function confirmGap(
  reading: MoveReading,
  confirmation: readonly MoveEvaluation[],
  playedUci: string,
): MoveReading {
  const played = confirmation.find(({ moveUci }) => moveUci === playedUci);
  const other = confirmation.find(({ moveUci }) => moveUci !== playedUci);
  if (played === undefined || other === undefined) return reading;
  const gap = played.winningPercent - other.winningPercent;
  return { ...reading, bestOtherMove: reading.before - gap };
}

function readMoves({
  game,
  screened,
  evaluationsByPly,
  bestOtherMoveByPly,
  confirmationsByPly,
}: GameReadings): MoveReading[] {
  return game.movesUci.map((uci, ply) => {
    const bestOtherMove = bestOtherMoveByPly.get(ply)?.winningPercent ?? null;
    const compared = evaluationsByPly.get(ply);
    const reading =
      (compared && readComparedMove(compared, uci, bestOtherMove)) ??
      readScreenedMove(game, screened, ply, bestOtherMove);
    const confirmation = confirmationsByPly.get(ply);
    return confirmation === undefined ? reading : confirmGap(reading, confirmation, uci);
  });
}

export function listGapsToConfirm(
  gameReadings: Omit<GameReadings, 'confirmationsByPly'>,
): MoveComparison[] {
  const { game, bestOtherMoveByPly } = gameReadings;
  const readings = readMoves({ ...gameReadings, confirmationsByPly: new Map() });
  return readings.flatMap((reading, ply) => {
    const bestOther = bestOtherMoveByPly.get(ply);
    if (bestOther === undefined || !isOnlyGoodMove(reading)) return [];
    return [{ ply, movesUci: [String(game.movesUci[ply]), bestOther.moveUci] }];
  });
}

export function gradeGame(gameReadings: GameReadings): GradedGame {
  const { game, evaluationsByPly } = gameReadings;
  const { movesUci, readerSide } = game;
  const readings = readMoves(gameReadings);
  const grades = readings.map((reading, ply) =>
    gradeMove(reading, readings[ply - 1], () =>
      isPieceSacrificed(replayMoves(movesUci.slice(0, ply)), String(movesUci[ply])),
    ),
  );
  const blunders = [...evaluationsByPly]
    .filter(([ply]) => selectSideOfPly(ply) === readerSide)
    .map(([ply, evaluations]) => decideBlunder(game, ply, evaluations, grades[ply]));
  return { blunders: blunders.filter((blunder) => blunder !== null), grades };
}
