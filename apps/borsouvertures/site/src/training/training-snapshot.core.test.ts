import { describe, expect, it } from 'vitest';
import {
  buildChoiceStep,
  buildHiddenMoves,
  buildMovesStep,
  buildSquaresStep,
  buildTrainingCard,
  ROOKS_ASKED,
  ROOKS_BEFORE_INTRO,
  say,
} from './training-machine.test-utils';
import {
  hasNothingToRead,
  INITIAL_SNAPSHOT,
  isLastStep,
  isOnlyPieceMissing,
  isRightMove,
  selectAskedStep,
  selectHiddenMoves,
  selectHiddenMovesReplay,
  selectQuestionFen,
  selectSquareCount,
} from './training-snapshot.core';

// @FollowsBlueprint test-pure-unit
describe('the asked step', () => {
  const squares = buildSquaresStep();
  const card = buildTrainingCard('one', { steps: [buildChoiceStep(), squares] });

  it('is the one the snapshot points at', () => {
    expect(selectAskedStep(INITIAL_SNAPSHOT)).toBeNull();
    expect(selectAskedStep({ ...INITIAL_SNAPSHOT, card, stepIndex: 1 })).toBe(squares);
    expect(selectAskedStep({ ...INITIAL_SNAPSHOT, card, stepIndex: 2 })).toBeNull();
  });

  it('knows whether it is the last', () => {
    expect(isLastStep(INITIAL_SNAPSHOT)).toBe(false);
    expect(isLastStep({ ...INITIAL_SNAPSHOT, card, stepIndex: 0 })).toBe(false);
    expect(isLastStep({ ...INITIAL_SNAPSHOT, card, stepIndex: 1 })).toBe(true);
  });
});

describe('selectQuestionFen', () => {
  it('is the position once the intro move is played', () => {
    const board = {
      fen: ROOKS_BEFORE_INTRO,
      orientation: 'white',
      introMoveUci: 'b8a8',
      arePiecesHidden: false,
    } as const;
    expect(selectQuestionFen(buildTrainingCard('one', { board }))).toBe(ROOKS_ASKED);
    expect(selectQuestionFen(buildTrainingCard('one', { board: null }))).toBe(
      '8/8/8/8/8/8/8/8 w - - 0 1',
    );
  });
});

describe('hasNothingToRead', () => {
  it('looks at the feedback, and at the explanation after the last step', () => {
    const plain = buildTrainingCard('one');
    const explained = buildTrainingCard('one', { explanation: say('Because') });
    const step = buildChoiceStep();
    const stepWithFeedback = buildChoiceStep({ feedback: say('Yes') });
    expect(hasNothingToRead(plain, step, true)).toBe(true);
    expect(hasNothingToRead(plain, stepWithFeedback, true)).toBe(false);
    expect(hasNothingToRead(explained, step, true)).toBe(false);
    expect(hasNothingToRead(explained, step, false)).toBe(true);
  });
});

describe('the moves to imagine', () => {
  const step = buildChoiceStep({ hiddenMoves: buildHiddenMoves() });
  const final = '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 3';

  it('are something to read', () => {
    expect(hasNothingToRead(buildTrainingCard('one'), step, true)).toBe(false);
  });

  it('are on a choice or on squares that carry them, never on moves to play', () => {
    expect(selectHiddenMoves(step)).toEqual(buildHiddenMoves());
    expect(selectHiddenMoves(buildSquaresStep({ hiddenMoves: buildHiddenMoves() }))).toEqual(
      buildHiddenMoves(),
    );
    expect(selectHiddenMoves(buildChoiceStep())).toBeNull();
    expect(selectHiddenMoves(buildMovesStep())).toBeNull();
  });

  it('are replayed one position at a time, or as the last one when motion is reduced', () => {
    const replay = selectHiddenMovesReplay(ROOKS_ASKED, step, false);
    expect(replay.fen).toBe(ROOKS_ASKED);
    expect(replay.laterFens).toHaveLength(3);
    expect(replay.laterFens.at(-1)).toBe(final);
    expect(selectHiddenMovesReplay(ROOKS_ASKED, step, true)).toEqual({ fen: final, laterFens: [] });
  });

  it('leave the board as it is when there is none', () => {
    const still = { fen: ROOKS_ASKED, laterFens: [] };
    expect(selectHiddenMovesReplay(ROOKS_ASKED, buildChoiceStep(), false)).toEqual(still);
    expect(selectHiddenMovesReplay(ROOKS_ASKED, buildChoiceStep(), true)).toEqual(still);
  });
});

describe('the piece of a promotion', () => {
  const promotions = buildMovesStep({
    solutionUci: ['f2g1n', 'c1c2', 'e2e1r'],
    acceptedFirstMovesUci: ['f2f1b'],
  });
  const asked = {
    ...INITIAL_SNAPSHOT,
    fen: '8/8/8/8/8/8/4pp2/k1K3R1 b - - 0 1',
    card: buildTrainingCard('promotion', { steps: [promotions] }),
  };
  const askedLater = {
    ...asked,
    fen: '8/8/8/8/8/8/2K1pp2/k7 b - - 0 1',
    playedMovesUci: ['f2g1n', 'c1c2'],
  };

  it('is right on the move of the line, on an accepted first move and on a mate', () => {
    expect(isRightMove(asked, promotions, 'f2g1n')).toBe(true);
    expect(isRightMove(asked, promotions, 'f2f1b')).toBe(true);
    expect(isRightMove(asked, promotions, 'f2g1q')).toBe(false);
    expect(isRightMove(asked, promotions, 'a1a8')).toBe(false);
    expect(isRightMove(askedLater, promotions, 'e2e1r')).toBe(true);
    expect(isRightMove(askedLater, promotions, 'f2f1b')).toBe(false);
    const mate = { ...asked, fen: ROOKS_ASKED.replace('r5k1', '6k1') };
    expect(isRightMove(mate, promotions, 'e2e8')).toBe(true);
  });

  it('is all that is missing when the squares are those of an expected move', () => {
    expect(isOnlyPieceMissing(asked, 'f2g1q')).toBe(true);
    expect(isOnlyPieceMissing(asked, 'f2f1q')).toBe(true);
    expect(isOnlyPieceMissing(asked, 'f2g1n')).toBe(false);
    expect(isOnlyPieceMissing(asked, 'e2e1q')).toBe(false);
    expect(isOnlyPieceMissing(askedLater, 'e2e1q')).toBe(true);
    expect(isOnlyPieceMissing(askedLater, 'f2f1q')).toBe(false);
  });

  it('is never missing from a mate, nor from a step with no move to play', () => {
    const mate = {
      ...INITIAL_SNAPSHOT,
      fen: '6k1/4Pppp/8/8/8/8/8/6K1 w - - 0 1',
      card: buildTrainingCard('mate', { steps: [buildMovesStep({ solutionUci: ['e7e8r'] })] }),
    };
    expect(isOnlyPieceMissing(mate, 'e7e8q')).toBe(false);
    expect(isOnlyPieceMissing(INITIAL_SNAPSHOT, 'e7e8q')).toBe(false);
    const choice = buildTrainingCard('choice', { steps: [buildChoiceStep()] });
    expect(isOnlyPieceMissing({ ...mate, card: choice }, 'e7e8q')).toBe(false);
  });
});

describe('selectSquareCount', () => {
  it('counts the squares found when the answer holds several', () => {
    const several = buildSquaresStep({ answerSquares: ['c3', 'a3'] });
    expect(selectSquareCount(several, { foundSquares: ['c3'] })).toEqual({ found: 1, total: 2 });
  });

  it('counts nothing for one square, nor for another kind of step', () => {
    const one = buildSquaresStep({ answerSquares: ['c3'] });
    expect(selectSquareCount(one, { foundSquares: [] })).toBeNull();
    expect(selectSquareCount(buildChoiceStep(), { foundSquares: [] })).toBeNull();
  });
});
