import { type Chess, type Color, SQUARES } from 'chess.js';
import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import { listInSeededOrder, placeAnswer } from '@/training/openings/seeded-order.utils';
import type { ChoiceStep, SquaresStep, TextRef } from '@/training/training-card.types';
import { type HiddenMoves, type PlayedLine, removeCheckSigns } from './blindfold-lines.core';
import { selectYesNo, YES_NO_CHOICES } from './square-cards.core';

type BlindfoldStep = ChoiceStep | SquaresStep;

export interface BlindfoldQuestion {
  step: BlindfoldStep;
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
    check: 'drills.vision.blindfold.check.prompt-white',
    capture: 'drills.vision.blindfold.capture.prompt-white',
    findMove: 'drills.vision.blindfold.find-move.prompt-white',
  },
  b: {
    check: 'drills.vision.blindfold.check.prompt-black',
    capture: 'drills.vision.blindfold.capture.prompt-black',
    findMove: 'drills.vision.blindfold.find-move.prompt-black',
  },
} as const satisfies Record<Color, Record<string, string>>;

function buildQuestion(
  step: BlindfoldStep,
  explanationKey: string,
  values: Record<string, string>,
): BlindfoldQuestion {
  return { step, explanation: { kind: 'key', key: explanationKey, values } };
}

function listAnswerTexts(step: BlindfoldStep): readonly string[] {
  return step.kind === 'squares' ? step.answerSquares : [removeCheckSigns(step.answerId)];
}

// @FollowsBlueprint core-decision
export function isAnswerWritten(step: BlindfoldStep, { text }: HiddenMoves): boolean {
  return listAnswerTexts(step).every((answer) => text.en.includes(answer));
}

function listCheckingSquares(game: Chess): string[] {
  const readerColor = game.turn();
  return game
    .findPiece({ type: 'k', color: readerColor })
    .flatMap((square) => game.attackers(square, OPPONENT_BY_COLOR[readerColor]));
}

export function askCheck({ game, text, movesUci }: HiddenMoves): BlindfoldQuestion {
  const isInCheck = game.inCheck();
  return buildQuestion(
    {
      kind: 'choice',
      prompt: { kind: 'key', key: TURN_KEYS[game.turn()].check },
      choices: YES_NO_CHOICES,
      answerId: selectYesNo(isInCheck),
      feedback: null,
      hiddenMoves: { text, playedAfterAnswerUci: movesUci },
    },
    isInCheck
      ? 'drills.vision.blindfold.check.explanation-yes'
      : 'drills.vision.blindfold.check.explanation-no',
    { attackers: listCheckingSquares(game).join(SQUARE_SEPARATOR) },
  );
}

export function askCaptures({ game, text, movesUci }: HiddenMoves): BlindfoldQuestion | null {
  const captures = game.moves().map((san) => CAPTURE_SQUARE.exec(san)?.[1]);
  const squares = [...new Set(captures)].filter((square) => square !== undefined).toSorted();
  const isAskable =
    squares.length > 0 && squares.length <= MOST_CAPTURES && !EN_PASSANT_FEN.test(game.fen());
  if (!isAskable) return null;
  return buildQuestion(
    {
      kind: 'squares',
      prompt: { kind: 'key', key: TURN_KEYS[game.turn()].capture },
      answerSquares: squares,
      feedback: null,
      hiddenMoves: { text, playedAfterAnswerUci: movesUci },
    },
    'drills.vision.blindfold.capture.explanation',
    { squares: squares.join(SQUARE_SEPARATOR) },
  );
}

export function askCheckingMove(
  { game, text, movesUci, seed }: HiddenMoves,
  line: PlayedLine,
): BlindfoldQuestion | null {
  const answer = String(line.movesSan.at(-1));
  const answerUci = String(line.movesUci.at(-1));
  const departure = answerUci.slice(0, SQUARE_LENGTH);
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
      prompt: { kind: 'key', key: TURN_KEYS[game.turn()].findMove },
      choices: placeAnswer(answer, wrongMoves, seed).map((san) => ({
        id: san,
        label: { kind: 'content', text: formatLocalizedMove(removeCheckSigns(san)) },
      })),
      answerId: answer,
      feedback: null,
      hiddenMoves: { text, playedAfterAnswerUci: [...movesUci, answerUci] },
    },
    'drills.vision.blindfold.find-move.explanation',
    { moveEnglish: move.en, moveFrench: move.fr },
  );
}
