import type { Side } from '@/state/persistedState.utils';
import {
  readSideToMove,
  readStockfishEvaluation,
  selectWhiteSharePercent,
} from './stockfish-evaluation.core';

export interface MoveEvaluation {
  moveUci: string;
  winningPercent: number;
}

export const SCREENING_DEPTH = 10;
export const SCREENING_NODE_LIMIT = 200_000;
export const COMPARISON_DEPTH = 10;
export const COMPARISON_NODE_LIMIT = 400_000;

const SCREENING_SEARCH = `go depth ${SCREENING_DEPTH} nodes ${SCREENING_NODE_LIMIT}`;
const EVERY_MOVE_LINE_COUNT = 256;
const FULL_PERCENT = 100;
const COMPARED_MOVE_PATTERN = /\bmultipv \d+ .*\bpv ([a-h][1-8][a-h][1-8][bnqr]?)\b/;

const FULL_STRENGTH_COMMANDS = [
  'setoption name UCI_LimitStrength value false',
  'setoption name Skill Level value 20',
];

export const COMMANDS_BEFORE_A_GAME: readonly string[] = ['ucinewgame'];
export const COMMANDS_AFTER_A_COMPARISON: readonly string[] = ['setoption name MultiPV value 1'];

// @FollowsBlueprint core-projection
export function listScreeningCommands(fen: string): string[] {
  return [...FULL_STRENGTH_COMMANDS, `position fen ${fen}`, SCREENING_SEARCH];
}

export function listChosenMovesCommands(fen: string, movesUci: readonly string[]): string[] {
  return [
    ...FULL_STRENGTH_COMMANDS,
    `position fen ${fen}`,
    `${SCREENING_SEARCH} searchmoves ${movesUci.join(' ')}`,
  ];
}

export function listComparisonCommands(fen: string, movesUci: readonly string[] = []): string[] {
  const chosenMoves = movesUci.length === 0 ? '' : ` searchmoves ${movesUci.join(' ')}`;
  return [
    ...FULL_STRENGTH_COMMANDS,
    `setoption name MultiPV value ${EVERY_MOVE_LINE_COUNT}`,
    `position fen ${fen}`,
    `go depth ${COMPARISON_DEPTH} nodes ${COMPARISON_NODE_LIMIT}${chosenMoves}`,
  ];
}

export function readWinningPercent(
  lines: readonly string[],
  fen: string,
  side: Side,
): number | null {
  const evaluation = readStockfishEvaluation(lines, fen);
  if (evaluation === null) return null;
  const whitePercent = selectWhiteSharePercent(evaluation);
  return side === 'white' ? whitePercent : FULL_PERCENT - whitePercent;
}

export function readMoveEvaluations(lines: readonly string[], fen: string): MoveEvaluation[] {
  const side = readSideToMove(fen);
  const percentByMove = new Map<string, number>();
  for (const line of lines) {
    const moveUci = COMPARED_MOVE_PATTERN.exec(line)?.[1];
    const winningPercent = readWinningPercent([line], fen, side);
    if (moveUci === undefined || winningPercent === null) continue;
    percentByMove.set(moveUci, winningPercent);
  }
  return [...percentByMove]
    .map(([moveUci, winningPercent]) => ({ moveUci, winningPercent }))
    .toSorted((left, right) => right.winningPercent - left.winningPercent);
}
