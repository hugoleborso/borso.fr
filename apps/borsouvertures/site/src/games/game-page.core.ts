import { Chess } from 'chess.js';
import type { CardId } from '@domain/review-event.core';
import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import type { LocalizedText } from '@/training/training-card.types';
import {
  type BlunderCost,
  buildBlunderCardId,
  decideBlunderCost,
  isPlayedInAHurry,
} from './blunder-cards.core';
import type { GameAnalysisProgress } from './game-analysis.types';
import type { GameAnalysis, GameBlunder, PlayedGame } from './played-game.types';

const PLIES_PER_MOVE = 2;
const STARTING_FEN = new Chess().fen();

export interface GameStep {
  fen: string;
  fromSquare: string;
  toSquare: string;
  notation: LocalizedText;
}

export type BlunderStanding = 'to-replay' | 'replayed' | 'hurried';

export interface BlunderView {
  ply: number;
  playedUci: string;
  betterUci: string;
  played: LocalizedText;
  better: LocalizedText;
  cost: BlunderCost;
  standing: BlunderStanding;
}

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
  return { en: `${moveNumber}${dots} ${en}`, fr: `${moveNumber}${dots} ${fr}` };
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

export function buildStepHighlights(
  step: GameStep | null,
  backgroundColor: string,
): Record<string, { backgroundColor: string }> {
  if (step === null) return {};
  return { [step.fromSquare]: { backgroundColor }, [step.toSquare]: { backgroundColor } };
}

function decideStanding(
  game: PlayedGame,
  { ply }: GameBlunder,
  recalledCardIds: ReadonlySet<CardId>,
): BlunderStanding {
  if (isPlayedInAHurry(game, ply)) return 'hurried';
  return recalledCardIds.has(buildBlunderCardId(game.id, ply)) ? 'replayed' : 'to-replay';
}

// @FollowsBlueprint core-projection
export function listBlunderViews(
  game: PlayedGame,
  analysis: GameAnalysis | undefined,
  recalledCardIds: ReadonlySet<CardId>,
): BlunderView[] {
  return (analysis?.blunders ?? []).map((blunder) => ({
    ply: blunder.ply,
    playedUci: blunder.playedUci,
    betterUci: blunder.bestUci,
    played: numberMove(blunder.ply, new Chess(blunder.fen).move(blunder.playedUci).san),
    better: formatLocalizedMove(new Chess(blunder.fen).move(blunder.bestUci).san),
    cost: decideBlunderCost(blunder.winningPercentBefore, blunder.winningPercentAfter),
    standing: decideStanding(game, blunder, recalledCardIds),
  }));
}

export function selectGamePageState(
  gameId: string,
  blunders: readonly BlunderView[] | null,
  progress: GameAnalysisProgress,
  isAsked: boolean,
): GamePageState {
  if (blunders !== null) {
    return blunders.every(({ standing }) => standing === 'hurried')
      ? 'nothing-to-replay'
      : 'to-replay';
  }
  const isRunning = progress.status === 'running';
  if (isRunning && progress.gameId === gameId) return 'running';
  if (isRunning && isAsked) return 'next-in-line';
  return progress.status === 'failed' && isAsked ? 'failed' : 'not-analysed';
}
