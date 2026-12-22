import { formatLocalizedMove } from './openings/localized-notation.utils';
import type { ReviewOutcome } from '@domain/review-event.core';
import type { BoardMover } from '@/components/atoms/board-gesture.utils';
import { type BoardMark, PLAYED_SQUARE } from '@/components/atoms/board-mark.utils';
import { uciToSquare } from '@/openings/uciSquare.utils';
import type { Side } from '@/state/persistedState.utils';
import type { LocalizedText, TextRef, TrainingCard, TrainingStep } from './training-card.types';
import { describeLine } from './training-line.utils';
import type { TrainingSnapshot } from './training-machine.types';
import { selectAskedStep, selectQuestion, selectQuestionFen } from './training-snapshot.core';

export type ChoiceTone = 'open' | 'right' | 'wrong' | 'faded';
export type ChoiceLayout = 'grid' | 'list';
export type ComboTier = 'none' | 'building' | 'warm' | 'hot' | 'blazing';
export type SummaryTier = 'perfect' | 'good' | 'practice';
export type SquareTone = 'right' | 'wrong';
export type ProgressMark = ReviewOutcome | 'current' | 'ahead';
export type StepTextTranslator = (key: string, values: Record<string, string | number>) => string;

const LONGEST_GRID_LABEL = 34;
const BUILDING_COMBO = 2;
const WARM_COMBO = 3;
const HOT_COMBO = 5;
const BLAZING_COMBO = 10;
const CELEBRATED_COMBOS: ReadonlySet<number> = new Set([WARM_COMBO, HOT_COMBO, BLAZING_COMBO]);
const SHARDS_BY_COMBO_TIER: Record<ComboTier, number> = {
  none: 14,
  building: 16,
  warm: 20,
  hot: 26,
  blazing: 36,
};
const GOOD_SHARE = 0.6;
const PERCENT = 100;
const METER_BEAD_COUNT = 10;

export type MeterBeadTone = 'filled' | 'last' | 'empty';

export interface MeterBead {
  id: string;
  order: number;
  tone: MeterBeadTone;
}

export function selectLocalizedText(text: LocalizedText, language: string): string {
  return language === 'fr' ? text.fr : text.en;
}

// @FollowsBlueprint core-view-projection
export function selectTrainingText(
  ref: TextRef,
  language: string,
  translate: StepTextTranslator,
): string {
  if (ref.kind === 'content') return selectLocalizedText(ref.text, language);
  const values = Object.fromEntries<string | number>(
    Object.entries(ref.values ?? {}).map(([name, value]) => [
      name,
      typeof value === 'object' ? selectLocalizedText(value, language) : value,
    ]),
  );
  return translate(ref.key, values);
}

export function selectSessionPosition(snapshot: TrainingSnapshot): number {
  const askedAhead = snapshot.cardOutcome === null ? 1 : 0;
  return Math.min(snapshot.outcomes.length + askedAhead, snapshot.cardCount);
}

export function listProgressMarks(snapshot: TrainingSnapshot): ProgressMark[] {
  return Array.from({ length: snapshot.cardCount }, (_, index) => {
    const outcome = snapshot.outcomes[index];
    if (outcome !== undefined) return outcome;
    const isAsked = snapshot.cardOutcome === null && index === snapshot.outcomes.length;
    return isAsked ? 'current' : 'ahead';
  });
}

export function selectChoiceTone(
  choiceId: string,
  answerId: string,
  snapshot: TrainingSnapshot,
): ChoiceTone {
  if (snapshot.stepOutcome === null) return 'open';
  if (choiceId === answerId) return 'right';
  return choiceId === snapshot.chosenId ? 'wrong' : 'faded';
}

export function selectChoiceLayout(labels: readonly string[]): ChoiceLayout {
  return labels.every((label) => label.length <= LONGEST_GRID_LABEL) ? 'grid' : 'list';
}

export function selectComboTier(combo: number): ComboTier {
  if (combo >= BLAZING_COMBO) return 'blazing';
  if (combo >= HOT_COMBO) return 'hot';
  if (combo >= WARM_COMBO) return 'warm';
  return combo >= BUILDING_COMBO ? 'building' : 'none';
}

export function hasReachedComboTier(combo: number): boolean {
  return CELEBRATED_COMBOS.has(combo);
}

export function selectShardCount(combo: number): number {
  return SHARDS_BY_COMBO_TIER[selectComboTier(combo)];
}

export function isBoardShaken(snapshot: TrainingSnapshot): boolean {
  return snapshot.wrongSquare !== null || snapshot.wrongMoveUci !== null;
}

export function countRecalled(snapshot: TrainingSnapshot): number {
  return snapshot.outcomes.filter((outcome) => outcome === 'recalled').length;
}

export function selectSummaryTier(recalledCount: number, cardCount: number): SummaryTier {
  if (recalledCount === cardCount) return 'perfect';
  return recalledCount >= cardCount * GOOD_SHARE ? 'good' : 'practice';
}

export function selectGoalPercent(points: number, goal: number): number {
  return Math.round(Math.min(1, points / goal) * PERCENT);
}

export function selectTrainingMark(snapshot: TrainingSnapshot): BoardMark | null {
  const step = selectAskedStep(snapshot);
  if (snapshot.stepOutcome === null || step === null || step.kind === 'choice') return null;
  if (step.kind === 'squares') {
    return {
      tone: snapshot.stepOutcome,
      square: snapshot.wrongSquare ?? snapshot.foundSquares.at(-1) ?? null,
    };
  }
  if (snapshot.stepOutcome === 'recalled') return { tone: 'recalled', square: PLAYED_SQUARE };
  const { wrongMoveUci, isBoardMoving } = snapshot;
  return wrongMoveUci !== null && isBoardMoving
    ? { tone: 'missed', square: uciToSquare(wrongMoveUci) }
    : null;
}

export function listAnswerArrows(snapshot: TrainingSnapshot): string[] {
  return snapshot.answerMoveUci === null ? [] : [snapshot.answerMoveUci];
}

export function selectSquareTones(snapshot: TrainingSnapshot): Record<string, SquareTone> {
  const step = selectAskedStep(snapshot);
  if (step?.kind !== 'squares') return {};
  const rightSquares = snapshot.stepOutcome === null ? snapshot.foundSquares : step.answerSquares;
  const wrongSquares = snapshot.wrongSquare === null ? [] : [snapshot.wrongSquare];
  return Object.fromEntries([
    ...rightSquares.map((square): [string, SquareTone] => [square, 'right']),
    ...wrongSquares.map((square): [string, SquareTone] => [square, 'wrong']),
  ]);
}

export function selectAnswerText(
  card: TrainingCard,
  step: TrainingStep,
  readText: (ref: TextRef) => string,
): string {
  if (step.kind === 'squares') return step.answerSquares.join(', ');
  if (step.kind === 'choice') {
    return step.choices
      .filter((choice) => choice.id === step.answerId)
      .map((choice) => readText(choice.label))
      .join('');
  }
  const line = describeLine(selectQuestionFen(card), step.solutionUci);
  return readText({ kind: 'content', text: formatLocalizedMove(line) });
}

export function listVerdictTexts(
  snapshot: TrainingSnapshot,
  readText: (ref: TextRef) => string,
): string[] {
  const { card, cardOutcome } = snapshot;
  const step = selectAskedStep(snapshot);
  return [step?.feedback ?? null, cardOutcome === null ? null : (card?.explanation ?? null)]
    .filter((ref): ref is TextRef => ref !== null)
    .map((ref) => readText(ref));
}

export function selectReaderSide(card: TrainingCard): Side {
  return selectQuestionFen(card).split(' ')[1] === 'b' ? 'black' : 'white';
}

export function selectQuestionBoard(card: TrainingCard): { fen: string; orientation: Side } | null {
  if (card.board === null || card.board.arePiecesHidden) return null;
  return { fen: selectQuestionFen(card), orientation: card.board.orientation };
}

export function selectBoardMover(snapshot: TrainingSnapshot): BoardMover {
  const { card, phase, stepIndex } = snapshot;
  const question = phase === 'asking' ? selectQuestion(card, stepIndex) : null;
  return question?.step.kind === 'moves' ? selectReaderSide(question.card) : 'none';
}

export function selectShownVerdict(snapshot: TrainingSnapshot): ReviewOutcome | null {
  return snapshot.isMovingOnAlone ? null : snapshot.stepOutcome;
}

export function isPointsBurstShown(snapshot: TrainingSnapshot): boolean {
  return snapshot.gainedPoints > 0;
}

export function selectPromptBelowBoard(card: TrainingCard, prompt: string): string {
  return card.board === null ? '' : prompt;
}

export function listMeterBeads(percent: number): MeterBead[] {
  const filledCount = Math.floor((percent * METER_BEAD_COUNT) / PERCENT);
  return Array.from({ length: METER_BEAD_COUNT }, (_, order) => ({
    id: `bead-${String(order)}`,
    order,
    tone: selectBeadTone(order, filledCount),
  }));
}

function selectBeadTone(order: number, filledCount: number): MeterBeadTone {
  if (order + 1 === filledCount) return 'last';
  return order < filledCount ? 'filled' : 'empty';
}
