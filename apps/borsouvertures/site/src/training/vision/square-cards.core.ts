import { buildTrainingCardId } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';
import { hashText, listInSeededOrder, placeAnswer } from '@/training/openings/seeded-order.utils';
import type { TrainingBoard, TrainingCard, TrainingChoice } from '@/training/training-card.types';
import {
  ALL_SQUARES,
  formatSparsePlacement,
  isBishopMove,
  isDarkSquare,
  isKnightMove,
  listMirroredSquares,
  measureDistanceFromEdge,
  measureGap,
  readFileNumber,
  readRankNumber,
} from './board-geometry.core';

type MovingPiece = 'knight' | 'bishop';

const SIDES = ['white', 'black'] as const satisfies readonly Side[];
const RATING_PER_STEP_FROM_EDGE = 20;
const TAP_RATING_BY_SIDE = { white: 600, black: 760 } as const satisfies Record<Side, number>;
const NAME_RATING_BY_SIDE = { white: 640, black: 800 } as const satisfies Record<Side, number>;
const COLOR_RATING = 720;
const PIECE_MOVE_RATING = { knight: 860, bishop: 900 } as const satisfies Record<
  MovingPiece,
  number
>;
const RATING_PER_COLUMN_CROSSED = 20;
const LONGEST_NEAR_MISS = 3;
const PARITIES = 2;

const EMPTY_BOARD_FEN = `${formatSparsePlacement({ e1: 'K', e8: 'k' })} w - - 0 1`;

export const YES_NO_CHOICES: TrainingChoice[] = [
  { id: 'yes', label: { kind: 'key', key: 'drills.vision.answer.yes' } },
  { id: 'no', label: { kind: 'key', key: 'drills.vision.answer.no' } },
];

const COLOR_CHOICES: TrainingChoice[] = [
  { id: 'light', label: { kind: 'key', key: 'drills.vision.color.light' } },
  { id: 'dark', label: { kind: 'key', key: 'drills.vision.color.dark' } },
];

const PIECE_MOVE_KEYS = {
  knight: {
    prompt: 'drills.vision.knight-move.prompt',
    spokenPrompt: 'drills.vision.knight-move.spoken-prompt',
    explanation: 'drills.vision.knight-move.explanation',
  },
  bishop: {
    prompt: 'drills.vision.bishop-move.prompt',
    spokenPrompt: 'drills.vision.bishop-move.spoken-prompt',
    explanation: 'drills.vision.bishop-move.explanation',
  },
} as const satisfies Record<
  MovingPiece,
  { prompt: string; spokenPrompt: string; explanation: string }
>;

const MOVE_RULE_BY_PIECE = { knight: isKnightMove, bishop: isBishopMove } as const;

export function selectYesNo(isYes: boolean): string {
  return isYes ? 'yes' : 'no';
}

export function buildPlainChoices(labels: readonly string[]): TrainingChoice[] {
  return labels.map((label) => ({
    id: label,
    label: { kind: 'content', text: { en: label, fr: label } },
  }));
}

export function buildEmptyBoard(orientation: Side): TrainingBoard {
  return { fen: EMPTY_BOARD_FEN, orientation, introMoveUci: null, arePiecesHidden: true };
}

function rateSquare(square: string): number {
  return measureDistanceFromEdge(square) * RATING_PER_STEP_FROM_EDGE;
}

function buildTapCard(square: string, side: Side): TrainingCard {
  return {
    cardId: buildTrainingCardId('vision', `tap-${side}-${square}`),
    skill: 'vision',
    rating: TAP_RATING_BY_SIDE[side] + rateSquare(square),
    board: buildEmptyBoard(side),
    steps: [
      {
        kind: 'squares',
        prompt: {
          kind: 'key',
          key: 'drills.vision.tap.prompt',
          spokenKey: 'drills.vision.tap.spoken-prompt',
          values: { square },
        },
        answerSquares: [square],
        feedback: null,
      },
    ],
    explanation: null,
    sourceUrl: null,
  };
}

function selectKingFile(square: string): string {
  return square.startsWith('e') ? 'g' : 'e';
}

function buildNameCard(square: string, side: Side): TrainingCard {
  const subject = `name-${side}-${square}`;
  const kingFile = selectKingFile(square);
  const placement = formatSparsePlacement({
    [`${kingFile}1`]: 'K',
    [`${kingFile}8`]: 'k',
    [square]: 'N',
  });
  return {
    cardId: buildTrainingCardId('vision', subject),
    skill: 'vision',
    rating: NAME_RATING_BY_SIDE[side] + rateSquare(square),
    board: {
      fen: `${placement} b - - 0 1`,
      orientation: side,
      introMoveUci: null,
      arePiecesHidden: false,
    },
    steps: [
      {
        kind: 'choice',
        prompt: { kind: 'key', key: 'drills.vision.name.prompt' },
        choices: buildPlainChoices(placeAnswer(square, listMirroredSquares(square), subject)),
        answerId: square,
        feedback: null,
      },
    ],
    explanation: null,
    sourceUrl: null,
  };
}

function buildColorCard(square: string): TrainingCard {
  const file = readFileNumber(square);
  const rank = readRankNumber(square);
  return {
    cardId: buildTrainingCardId('vision', `color-${square}`),
    skill: 'vision',
    rating: COLOR_RATING + rateSquare(square),
    board: null,
    steps: [
      {
        kind: 'choice',
        prompt: { kind: 'key', key: 'drills.vision.color.prompt', values: { square } },
        choices: COLOR_CHOICES,
        answerId: isDarkSquare(square) ? 'dark' : 'light',
        feedback: null,
      },
    ],
    explanation: {
      kind: 'key',
      key: isDarkSquare(square)
        ? 'drills.vision.color.explanation.dark'
        : 'drills.vision.color.explanation.light',
      values: { square, letter: square.charAt(0), file, rank, total: file + rank },
    },
    sourceUrl: null,
  };
}

function isNearMiss(piece: MovingPiece, departure: string, arrival: string): boolean {
  const { files, ranks } = measureGap(departure, arrival);
  const isWorthAsking =
    piece === 'knight' ? Math.max(files, ranks) <= LONGEST_NEAR_MISS : files * ranks > 0;
  return isWorthAsking && departure !== arrival && !MOVE_RULE_BY_PIECE[piece](departure, arrival);
}

function buildPieceMoveCard(piece: MovingPiece, departure: string): TrainingCard {
  const seed = `${piece}-${departure}`;
  const isPossible = hashText(seed) % PARITIES === 0;
  const targets = ALL_SQUARES.filter((square) =>
    isPossible
      ? MOVE_RULE_BY_PIECE[piece](departure, square)
      : isNearMiss(piece, departure, square),
  );
  const arrival = String(listInSeededOrder(targets, seed).at(0));
  const gap = measureGap(departure, arrival);
  return {
    cardId: buildTrainingCardId('vision', `${piece}-move-${departure}-${arrival}`),
    skill: 'vision',
    rating: PIECE_MOVE_RATING[piece] + gap.files * RATING_PER_COLUMN_CROSSED,
    board: null,
    steps: [
      {
        kind: 'choice',
        prompt: {
          kind: 'key',
          key: PIECE_MOVE_KEYS[piece].prompt,
          spokenKey: PIECE_MOVE_KEYS[piece].spokenPrompt,
          values: { departure, arrival },
        },
        choices: YES_NO_CHOICES,
        answerId: selectYesNo(isPossible),
        feedback: null,
      },
    ],
    explanation: { kind: 'key', key: PIECE_MOVE_KEYS[piece].explanation, values: { ...gap } },
    sourceUrl: null,
  };
}

// @FollowsBlueprint core-projection
export function listSquareCards(): TrainingCard[] {
  return [
    ...SIDES.flatMap((side) => ALL_SQUARES.map((square) => buildTapCard(square, side))),
    ...SIDES.flatMap((side) => ALL_SQUARES.map((square) => buildNameCard(square, side))),
    ...ALL_SQUARES.map(buildColorCard),
    ...ALL_SQUARES.map((square) => buildPieceMoveCard('knight', square)),
    ...ALL_SQUARES.map((square) => buildPieceMoveCard('bishop', square)),
  ];
}
