import { type Chess, type Color, SQUARES } from 'chess.js';
import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import { listInSeededOrder, placeAnswer } from '@/training/openings/seeded-order.utils';
import type { TextRef, TrainingStep } from '@/training/training-card.types';
import { type HiddenMoves, type PlayedLine, removeCheckSigns } from './blindfold-lines.core';
import { ALL_SQUARES, measureGap } from './board-geometry.core';
import { buildPlainChoices, selectYesNo, YES_NO_CHOICES } from './square-cards.core';

export interface BlindfoldQuestion {
  step: TrainingStep;
  explanation: TextRef;
}

const SQUARE_SEPARATOR = ', ';
const SQUARE_LENGTH = 2;
const CAPTURE_SQUARE = /x([a-h][1-8])/;
const EN_PASSANT_FEN = / [a-h][36] \d+ \d+$/;
const WRONG_ANSWER_COUNT = 3;
const MOST_CAPTURES = 3;
const OPPONENT_BY_COLOR = { w: 'b', b: 'w' } as const satisfies Record<Color, Color>;

const TURN_KEYS = {
  w: {
    queen: 'drills.vision.blindfold.queen.prompt-white',
    check: 'drills.vision.blindfold.check.prompt-white',
    capture: 'drills.vision.blindfold.capture.prompt-white',
    findMove: 'drills.vision.blindfold.find-move.prompt-white',
  },
  b: {
    queen: 'drills.vision.blindfold.queen.prompt-black',
    check: 'drills.vision.blindfold.check.prompt-black',
    capture: 'drills.vision.blindfold.capture.prompt-black',
    findMove: 'drills.vision.blindfold.find-move.prompt-black',
  },
} as const satisfies Record<Color, Record<string, string>>;

function buildQuestion(
  step: TrainingStep,
  explanationKey: string,
  values: Record<string, string>,
): BlindfoldQuestion {
  return { step, explanation: { kind: 'key', key: explanationKey, values } };
}

// @FollowsBlueprint core-decision
export function askQueenSquare({
  game,
  moves,
  values,
  seed,
}: HiddenMoves): BlindfoldQuestion | null {
  const queenMove = moves.findLast(({ piece }) => piece === 'q');
  if (queenMove === undefined) return null;
  const { color, from: departure } = queenMove;
  const [square, ...otherSquares] = game.findPiece({ type: 'q', color });
  if (square === undefined || otherSquares.length > 0) return null;
  const neighbours = ALL_SQUARES.filter((candidate) => {
    const { files, ranks } = measureGap(square, candidate);
    return Math.max(files, ranks) === 1 && candidate !== departure;
  });
  const wrongSquares = [departure, ...listInSeededOrder(neighbours, seed)].slice(
    0,
    WRONG_ANSWER_COUNT,
  );
  return buildQuestion(
    {
      kind: 'choice',
      prompt: { kind: 'key', key: TURN_KEYS[color].queen, values },
      choices: buildPlainChoices(placeAnswer(square, wrongSquares, seed)),
      answerId: square,
      feedback: null,
    },
    'drills.vision.blindfold.queen.explanation',
    { square },
  );
}

function listCheckingSquares(game: Chess): string[] {
  const readerColor = game.turn();
  return game
    .findPiece({ type: 'k', color: readerColor })
    .flatMap((square) => game.attackers(square, OPPONENT_BY_COLOR[readerColor]));
}

export function askCheck({ game, values }: HiddenMoves): BlindfoldQuestion {
  const isInCheck = game.inCheck();
  return buildQuestion(
    {
      kind: 'choice',
      prompt: { kind: 'key', key: TURN_KEYS[game.turn()].check, values },
      choices: YES_NO_CHOICES,
      answerId: selectYesNo(isInCheck),
      feedback: null,
    },
    isInCheck
      ? 'drills.vision.blindfold.check.explanation-yes'
      : 'drills.vision.blindfold.check.explanation-no',
    { attackers: listCheckingSquares(game).join(SQUARE_SEPARATOR) },
  );
}

export function askCaptures({ game, values }: HiddenMoves): BlindfoldQuestion | null {
  const captures = game.moves().map((san) => CAPTURE_SQUARE.exec(san)?.[1]);
  const squares = [...new Set(captures)].filter((square) => square !== undefined).toSorted();
  const isAskable =
    squares.length > 0 && squares.length <= MOST_CAPTURES && !EN_PASSANT_FEN.test(game.fen());
  if (!isAskable) return null;
  return buildQuestion(
    {
      kind: 'squares',
      prompt: {
        kind: 'key',
        key: TURN_KEYS[game.turn()].capture,
        values: { ...values, squareCount: squares.length },
      },
      answerSquares: squares,
      feedback: null,
    },
    'drills.vision.blindfold.capture.explanation',
    { squares: squares.join(SQUARE_SEPARATOR) },
  );
}

export function askCheckingMove(
  { game, values, seed }: HiddenMoves,
  line: PlayedLine,
): BlindfoldQuestion | null {
  const answer = String(line.movesSan.at(-1));
  const departure = String(line.movesUci.at(-1)).slice(0, SQUARE_LENGTH);
  const wrongMoves = listInSeededOrder(
    SQUARES.filter((square) => square === departure)
      .flatMap((square) => game.moves({ square }))
      .filter((san) => removeCheckSigns(san) === san),
    seed,
  ).slice(0, WRONG_ANSWER_COUNT);
  if (wrongMoves.length < WRONG_ANSWER_COUNT) return null;
  const move = formatLocalizedMove(removeCheckSigns(answer));
  return buildQuestion(
    {
      kind: 'choice',
      prompt: { kind: 'key', key: TURN_KEYS[game.turn()].findMove, values },
      choices: placeAnswer(answer, wrongMoves, seed).map((san) => ({
        id: san,
        label: { kind: 'content', text: formatLocalizedMove(removeCheckSigns(san)) },
      })),
      answerId: answer,
      feedback: null,
    },
    'drills.vision.blindfold.find-move.explanation',
    { moveEnglish: move.en, moveFrench: move.fr },
  );
}
