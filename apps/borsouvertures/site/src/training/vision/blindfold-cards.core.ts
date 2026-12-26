import { buildTrainingCardId } from '@domain/review-event.core';
import type { Opening } from '@/openings/types';
import type { TrainingCard } from '@/training/training-card.types';
import {
  type BlindfoldLines,
  buildBlindfoldLines,
  countHiddenMoves,
  type HiddenMoves,
  type PlayedLine,
  playHiddenMoves,
} from './blindfold-lines.core';
import {
  askCaptures,
  askCheck,
  askCheckingMove,
  type BlindfoldQuestion,
  isAnswerWritten,
} from './blindfold-questions.core';

interface BlindfoldDrill {
  name: string;
  rating: number;
  cardCount: number;
  pliesAfterQuestion: number;
  listLines: (lines: BlindfoldLines) => readonly PlayedLine[];
  ask: (hidden: HiddenMoves, line: PlayedLine) => BlindfoldQuestion | null;
}

const QUIET_PIECE_MOVE = /^[BNQ][^+]*$/;
const IDENTITY_RADIX = 36;
const RATING_PER_HIDDEN_MOVE = 250;
const PARITIES = 2;

const BLINDFOLD_DRILLS: readonly BlindfoldDrill[] = [
  {
    name: 'check',
    rating: 1000,
    cardCount: 24,
    pliesAfterQuestion: 0,
    listLines: ({ endingInCheck }) =>
      endingInCheck.filter(({ identity }) => identity % PARITIES === 0),
    ask: askCheck,
  },
  {
    name: 'no-check',
    rating: 1000,
    cardCount: 24,
    pliesAfterQuestion: 0,
    listLines: ({ whole }) =>
      whole.filter(({ movesSan }) => QUIET_PIECE_MOVE.test(String(movesSan.at(-1)))),
    ask: askCheck,
  },
  {
    name: 'capture',
    rating: 1350,
    cardCount: 26,
    pliesAfterQuestion: 0,
    listLines: ({ whole }) => whole,
    ask: askCaptures,
  },
  {
    name: 'find-move',
    rating: 1400,
    cardCount: 28,
    pliesAfterQuestion: 1,
    listLines: ({ endingInCheck }) =>
      endingInCheck.filter(({ identity }) => identity % PARITIES === 1),
    ask: askCheckingMove,
  },
];

function buildBlindfoldCard(drill: BlindfoldDrill, line: PlayedLine): TrainingCard | null {
  const hidden = playHiddenMoves(line, line.movesUci.length - drill.pliesAfterQuestion);
  const question = drill.ask(hidden, line);
  if (question === null || isAnswerWritten(question.step, hidden)) return null;
  return {
    cardId: buildTrainingCardId(
      'vision',
      `blindfold-${drill.name}-${line.identity.toString(IDENTITY_RADIX)}`,
    ),
    skill: 'vision',
    rating: drill.rating + (countHiddenMoves(line) - 1) * RATING_PER_HIDDEN_MOVE,
    board: {
      fen: hidden.fenBefore,
      orientation: 'white',
      introMoveUci: null,
      arePiecesHidden: false,
    },
    steps: [question.step],
    explanation: question.explanation,
    sourceUrl: null,
  };
}

function listDrillCards(drill: BlindfoldDrill, lines: BlindfoldLines): TrainingCard[] {
  const cards: TrainingCard[] = [];
  for (const line of drill.listLines(lines)) {
    if (cards.length === drill.cardCount) break;
    const card = buildBlindfoldCard(drill, line);
    if (card !== null) cards.push(card);
  }
  return cards;
}

// @FollowsBlueprint core-projection
export function listBlindfoldCards(openings: readonly Opening[]): TrainingCard[] {
  const lines = buildBlindfoldLines(openings);
  return BLINDFOLD_DRILLS.flatMap((drill) => listDrillCards(drill, lines));
}
