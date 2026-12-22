import type { Side } from '@/state/persistedState.utils';
import type { LocalizedText } from '../training-card.types';

export interface WrittenChoice {
  id: string;
  text: LocalizedText;
}

export interface CataloguePlan {
  id: string;
  label: LocalizedText;
}

export interface StrategyPlan {
  id: string;
  moveUci: string;
}

// @FollowsBlueprint domain-types-module
export interface StrategyEntry {
  id: string;
  fen: string;
  rating: number;
  question: LocalizedText;
  plans: StrategyPlan[];
  planAnswerId: string;
  reasons: WrittenChoice[];
  reasonAnswerId: string;
  planFeedback: LocalizedText;
  explanation: LocalizedText;
  source?: string;
}

export interface PatternPosition {
  id: string;
  fen: string;
  orientation: Side;
  alsoShows?: string[];
}

export interface PatternEntry {
  id: string;
  rating: number;
  name: LocalizedText;
  idea: LocalizedText;
  plansForReader: LocalizedText;
  positions: PatternPosition[];
}

export interface WordExample {
  fen: string;
  orientation: Side;
  highlight?: string[];
}

export interface WordEntry {
  id: string;
  rating: number;
  term: LocalizedText;
  definition: LocalizedText;
  example: WordExample | null;
  distractorIds: string[];
}

interface EndgameLessonBase {
  id: string;
  fen: string;
  orientation: Side;
  rating: number;
  question: LocalizedText;
  rule: LocalizedText;
}

export interface EndgameChoiceEntry extends EndgameLessonBase {
  kind: 'choice';
  choices: WrittenChoice[];
  answerId: string;
}

export interface EndgameMoveEntry extends EndgameLessonBase {
  kind: 'move';
  solutionUci: string[];
  acceptedFirstMovesUci?: string[];
}

export type EndgameEntry = EndgameChoiceEntry | EndgameMoveEntry;
