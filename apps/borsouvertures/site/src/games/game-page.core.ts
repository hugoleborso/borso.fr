import { Chess } from 'chess.js';
import { formatLocalizedMove, NO_BREAK_SPACE } from '@/training/openings/localized-notation.utils';
import type { LocalizedText } from '@/training/training-card.types';
import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { buildBlunderCardId, isPlayedInAHurry } from './blunder-cards.core';
import type { BookExit, BookLeaver } from './game-book.core';
import type { GameAnalysisProgress } from './game-analysis.types';
import type { GameAnalysis, GameBlunder, PlayedGame } from './played-game.types';

const MOVE_SEPARATOR = ', ';
const PLIES_PER_MOVE = 2;
const STARTING_FEN = new Chess().fen();

export interface GameStep {
  fen: string;
  fromSquare: string;
  toSquare: string;
  notation: LocalizedText;
}

export interface BetterMove {
  uci: string;
  notation: LocalizedText;
}

export interface BlunderView {
  ply: number;
  played: LocalizedText;
  better: BetterMove | null;
  isHurried: boolean;
}

export interface BookExitView {
  ply: number;
  by: BookLeaver;
  move: LocalizedText;
  moves: string[];
  movesText: LocalizedText | null;
}

export type BlunderDirection = 'previous' | 'next';

export type GamePageState =
  | 'not-analysed'
  | 'next-in-line'
  | 'running'
  | 'failed'
  | 'nothing-to-replay'
  | 'to-replay';

function numberMove(ply: number, san: string): LocalizedText {
  const moveNumber = String(Math.floor(ply / PLIES_PER_MOVE) + 1);
  const dots = ply % PLIES_PER_MOVE === 0 ? '.' : '...';
  const { en, fr } = formatLocalizedMove(san);
  const start = moveNumber + dots + NO_BREAK_SPACE;
  return { en: start + en, fr: start + fr };
}

export function listGameSteps(movesUci: readonly string[]): GameStep[] {
  const game = new Chess();
  return movesUci.map((uci, ply) => {
    const move = game.move(uci);
    return {
      fen: move.after,
      fromSquare: move.from,
      toSquare: move.to,
      notation: numberMove(ply, move.san),
    };
  });
}

export function selectGameStep(steps: readonly GameStep[], position: number): GameStep | null {
  return steps[position - 1] ?? null;
}

export function selectPositionFen(steps: readonly GameStep[], position: number): string {
  return selectGameStep(steps, position)?.fen ?? STARTING_FEN;
}

export function listGameStepSquares(step: GameStep | null): string[] {
  return step === null ? [] : [step.fromSquare, step.toSquare];
}

function selectBetterMove(
  game: PlayedGame,
  { ply, fen, bestUci }: GameBlunder,
  answeredCardIds: ReadonlySet<CardId>,
): BetterMove | null {
  const isAnswered = answeredCardIds.has(buildBlunderCardId(game.id, ply));
  if (!isAnswered && !isPlayedInAHurry(game, ply)) return null;
  return { uci: bestUci, notation: formatLocalizedMove(new Chess(fen).move(bestUci).san) };
}

export function selectAnsweredCardIds(
  events: readonly Pick<ReviewEvent, 'cardId'>[],
): ReadonlySet<CardId> {
  return new Set(events.map(({ cardId }) => cardId));
}

// @FollowsBlueprint core-projection
export function listBlunderViews(
  game: PlayedGame,
  analysis: GameAnalysis | undefined,
  answeredCardIds: ReadonlySet<CardId>,
): BlunderView[] {
  return (analysis?.blunders ?? []).map((blunder) => ({
    ply: blunder.ply,
    played: numberMove(blunder.ply, new Chess(blunder.fen).move(blunder.playedUci).san),
    better: selectBetterMove(game, blunder, answeredCardIds),
    isHurried: isPlayedInAHurry(game, blunder.ply),
  }));
}

export function listBlundersOutOfBook(
  blunders: readonly BlunderView[],
  analysis: Pick<GameAnalysis, 'grades'> | undefined,
  bookPlies: number,
): BlunderView[] {
  if (analysis?.grades === undefined) return [...blunders];
  return blunders.filter(({ ply }) => ply >= bookPlies);
}

function nameBookMoves(fen: string, ply: number, moves: readonly string[]): LocalizedText | null {
  const named = moves.map((uci, order) => {
    const { san } = new Chess(fen).move(uci);
    return order === 0 ? numberMove(ply, san) : formatLocalizedMove(san);
  });
  if (named.length === 0) return null;
  return {
    en: named.map(({ en }) => en).join(MOVE_SEPARATOR),
    fr: named.map(({ fr }) => fr).join(MOVE_SEPARATOR),
  };
}

function selectNamedPosition({ ply, by }: BookExit): number {
  return by === 'book-end' ? ply : ply + 1;
}

export function describeBookExit(
  exit: BookExit | null,
  steps: readonly GameStep[],
  blunders: readonly BlunderView[],
): BookExitView | null {
  if (exit === null) return null;
  const step = selectGameStep(steps, selectNamedPosition(exit));
  if (step === null) return null;
  const { ply, by } = exit;
  const isAnswerWaiting = blunders.some(
    (blunder) => blunder.ply === ply && blunder.better === null,
  );
  const moves = isAnswerWaiting ? [] : exit.moves;
  const movesText = nameBookMoves(selectPositionFen(steps, ply), ply, moves);
  return { ply, by, move: step.notation, moves, movesText };
}

export function selectArrowMoves(
  blunders: readonly BlunderView[],
  bookExit: BookExitView | null,
  position: number,
): string[] {
  const better = blunders.find(({ ply }) => ply === position)?.better;
  if (better !== null && better !== undefined) return [better.uci];
  return bookExit?.ply === position ? bookExit.moves : [];
}

export function findBlunderPosition(
  blunders: readonly BlunderView[],
  position: number,
  direction: BlunderDirection,
): number | null {
  const plies = blunders.map(({ ply }) => ply);
  const target =
    direction === 'previous'
      ? [...plies].reverse().find((ply) => ply < position)
      : plies.find((ply) => ply > position);
  return target ?? null;
}

export function isAnalysisRunning(state: GamePageState): boolean {
  return state === 'running';
}

export function selectGamePageState(
  gameId: string,
  blunders: readonly BlunderView[] | null,
  progress: GameAnalysisProgress,
  isAnalysisAwaited: boolean,
): GamePageState {
  const isRunning = progress.status === 'running';
  if (isRunning && progress.gameId === gameId) return 'running';
  if (isRunning && isAnalysisAwaited) return 'next-in-line';
  if (progress.status === 'failed' && isAnalysisAwaited) return 'failed';
  if (blunders === null) return 'not-analysed';
  return blunders.every(({ isHurried }) => isHurried) ? 'nothing-to-replay' : 'to-replay';
}
