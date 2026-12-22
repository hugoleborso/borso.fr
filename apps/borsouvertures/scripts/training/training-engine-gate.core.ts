import { Chess } from 'chess.js';
import { uciFromSquare, uciPromotion, uciToSquare } from '../../site/src/openings/uciSquare.utils';
import type { WrittenContent } from './written-content.schema';

export const TRAINING_SEARCH_DEPTH = 18;
export const ANSWER_MARGIN_CENTIPAWNS = 30;
export const WRONG_PLAN_MARGIN_CENTIPAWNS = 60;
export const WINNING_SCORE_CENTIPAWNS = 300;
export const WRONG_PLAN_CHANCES_WHEN_WINNING = 10;
export const ENDGAME_MOVE_CHANCES_MARGIN = 5;
const PERCENT = 100;
const WINNING_CHANCES_SLOPE = 0.003_682_08;
const PLIES_PER_FULL_MOVE = 2;

export type MoveRole = 'answer' | 'wrong-plan' | 'endgame-move';

export interface MoveToCheck {
  cardId: string;
  role: MoveRole;
  fen: string;
  moveUci: string;
}

export interface MoveScores {
  bestCentipawns: number;
  moveCentipawns: number;
  answerCentipawns: number;
}

export interface TrainingGateFinding extends MoveToCheck, MoveScores {
  isAccepted: boolean;
}

export function computeWinningChances(centipawns: number): number {
  return PERCENT / (1 + Math.exp(-WINNING_CHANCES_SLOPE * centipawns));
}

function computeChancesLost(fromCentipawns: number, toCentipawns: number): number {
  return computeWinningChances(fromCentipawns) - computeWinningChances(toCentipawns);
}

function isAnswerGood({ bestCentipawns, moveCentipawns }: MoveScores): boolean {
  return bestCentipawns - moveCentipawns <= ANSWER_MARGIN_CENTIPAWNS;
}

function isWrongPlanBad({ answerCentipawns, moveCentipawns }: MoveScores): boolean {
  const isWinning = answerCentipawns >= WINNING_SCORE_CENTIPAWNS;
  const isClearlyWorse =
    computeChancesLost(answerCentipawns, moveCentipawns) >= WRONG_PLAN_CHANCES_WHEN_WINNING;
  return (
    answerCentipawns - moveCentipawns >= WRONG_PLAN_MARGIN_CENTIPAWNS &&
    (!isWinning || isClearlyWorse)
  );
}

function isEndgameMoveGood({ bestCentipawns, moveCentipawns }: MoveScores): boolean {
  return (
    moveCentipawns >= WINNING_SCORE_CENTIPAWNS ||
    computeChancesLost(bestCentipawns, moveCentipawns) <= ENDGAME_MOVE_CHANCES_MARGIN
  );
}

const ACCEPTANCE_RULE_BY_ROLE: Record<MoveRole, (scores: MoveScores) => boolean> = {
  answer: isAnswerGood,
  'wrong-plan': isWrongPlanBad,
  'endgame-move': isEndgameMoveGood,
};

// @FollowsBlueprint core-decision
export function buildTrainingGateFinding(
  move: MoveToCheck,
  scores: MoveScores,
): TrainingGateFinding {
  return { ...move, ...scores, isAccepted: ACCEPTANCE_RULE_BY_ROLE[move.role](scores) };
}

function listStrategyMoves(entry: NonNullable<WrittenContent['strategy']>[number]): MoveToCheck[] {
  const answers = entry.plans.filter((plan) => plan.id === entry.planAnswerId);
  const wrongPlans = entry.plans.filter((plan) => plan.id !== entry.planAnswerId);
  const shared = { cardId: `strategy:${entry.id}`, fen: entry.fen };
  return [
    ...answers.map(({ moveUci }) => ({ ...shared, role: 'answer' as const, moveUci })),
    ...wrongPlans.map(({ moveUci }) => ({ ...shared, role: 'wrong-plan' as const, moveUci })),
  ];
}

function listEndgameMoves(entry: NonNullable<WrittenContent['endgames']>[number]): MoveToCheck[] {
  if (entry.kind === 'choice') return [];
  const shared = { cardId: `endgame:${entry.id}`, role: 'endgame-move' as const };
  const game = new Chess(entry.fen);
  const solution = entry.solutionUci.map((moveUci) => {
    const fen = game.fen();
    game.move({
      from: uciFromSquare(moveUci),
      to: uciToSquare(moveUci),
      promotion: uciPromotion(moveUci),
    });
    return { ...shared, fen, moveUci };
  });
  const firstMoves = (entry.acceptedFirstMovesUci ?? []).filter(
    (moveUci) => moveUci !== entry.solutionUci[0],
  );
  return [
    ...solution.filter((_, index) => index % PLIES_PER_FULL_MOVE === 0),
    ...firstMoves.map((moveUci) => ({ ...shared, fen: entry.fen, moveUci })),
  ];
}

export function listTrainingMoves(content: WrittenContent, cardId: string | null): MoveToCheck[] {
  return [
    ...(content.strategy ?? []).flatMap((entry) => listStrategyMoves(entry)),
    ...(content.endgames ?? []).flatMap((entry) => listEndgameMoves(entry)),
  ].filter((move) => cardId === null || move.cardId === cardId);
}

export function formatTrainingGateReport(findings: readonly TrainingGateFinding[]): string[] {
  const refused = findings.filter((finding) => !finding.isAccepted);
  return [
    ...refused.map(
      (finding) =>
        `${finding.cardId}: ${finding.role} ${finding.moveUci} scores ${finding.moveCentipawns}, the answer ${finding.answerCentipawns}, the best move ${finding.bestCentipawns}`,
    ),
    `${findings.length} moves checked at depth ${TRAINING_SEARCH_DEPTH}, ${refused.length} refused`,
  ];
}
