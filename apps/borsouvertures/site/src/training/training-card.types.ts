import type { CardId } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';

export type Skill =
  | 'tactics'
  | 'endgames'
  | 'openings'
  | 'patterns'
  | 'strategy'
  | 'words'
  | 'vision'
  | 'reflex'
  | 'blunders';

export interface LocalizedText {
  en: string;
  fr: string;
}

export type TextRef =
  | {
      kind: 'key';
      key: string;
      spokenKey?: string;
      values?: Record<string, string | number | LocalizedText>;
    }
  | { kind: 'content'; text: LocalizedText; spokenKey?: undefined };

export interface TrainingChoice {
  id: string;
  label: TextRef;
}

export interface StepHiddenMoves {
  text: LocalizedText;
  playedAfterAnswerUci: readonly string[];
}

export interface ChoiceStep {
  kind: 'choice';
  prompt: TextRef;
  choices: TrainingChoice[];
  answerId: string;
  feedback: TextRef | null;
  isTurnShown?: boolean;
  hiddenMoves?: StepHiddenMoves;
}

export interface MovesStep {
  kind: 'moves';
  prompt: TextRef | null;
  solutionUci: string[];
  acceptedFirstMovesUci: string[];
  feedback: TextRef | null;
  hiddenMoves?: never;
}

export interface SquaresStep {
  kind: 'squares';
  prompt: TextRef;
  answerSquares: string[];
  feedback: TextRef | null;
  isTurnShown?: boolean;
  hiddenMoves?: StepHiddenMoves;
}

export type TrainingStep = ChoiceStep | MovesStep | SquaresStep;

export interface TrainingBoard {
  fen: string;
  orientation: Side;
  introMoveUci: string | null;
  arePiecesHidden: boolean;
  highlightSquares?: readonly string[];
  movesFromStartUci?: readonly string[];
}

// @FollowsBlueprint domain-types-module
export interface TrainingCard {
  cardId: CardId;
  skill: Skill;
  rating: number;
  board: TrainingBoard | null;
  steps: [TrainingStep, ...TrainingStep[]];
  explanation: TextRef | null;
  sourceUrl: string | null;
  startingMoveUci?: string | undefined;
}

export interface TrainingSource {
  listCards: () => readonly TrainingCard[];
}
