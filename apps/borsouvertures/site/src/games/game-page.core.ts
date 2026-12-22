import { Chess } from 'chess.js';
import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import type { LocalizedText } from '@/training/training-card.types';
import { isPlayedInAHurry } from './blunder-cards.core';
import type { GameAnalysisProgress } from './game-analysis.types';
import type { GameAnalysis, PlayedGame } from './played-game.types';

const NO_BREAK_SPACE = '\u00A0';
const PLIES_PER_MOVE = 2;
const STARTING_FEN = new Chess().fen();

export interface GameStep {
  fen: string;
  fromSquare: string;
  toSquare: string;
  notation: LocalizedText;
}

export interface BlunderView {
  ply: number;
  betterUci: string;
  played: LocalizedText;
  better: LocalizedText;
  isHurried: boolean;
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

// @FollowsBlueprint core-projection
export function listBlunderViews(
  game: PlayedGame,
  analysis: GameAnalysis | undefined,
): BlunderView[] {
  return (analysis?.blunders ?? []).map((blunder) => ({
    ply: blunder.ply,
    betterUci: blunder.bestUci,
    played: numberMove(blunder.ply, new Chess(blunder.fen).move(blunder.playedUci).san),
    better: formatLocalizedMove(new Chess(blunder.fen).move(blunder.bestUci).san),
    isHurried: isPlayedInAHurry(game, blunder.ply),
  }));
}

export function findBlunderPosition(
  blunders: readonly BlunderView[],
  position: number,
  direction: BlunderDirection,
): number | null {
  const plies = blunders.map(({ ply }) => ply);
  const target =
    direction === 'previous'
      ? plies.findLast((ply) => ply < position)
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
  isAsked: boolean,
): GamePageState {
  if (blunders !== null) {
    return blunders.every(({ isHurried }) => isHurried) ? 'nothing-to-replay' : 'to-replay';
  }
  const isRunning = progress.status === 'running';
  if (isRunning && progress.gameId === gameId) return 'running';
  if (isRunning && isAsked) return 'next-in-line';
  return progress.status === 'failed' && isAsked ? 'failed' : 'not-analysed';
}
