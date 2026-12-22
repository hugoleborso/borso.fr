import { describe, expect, it } from 'vitest';
import {
  buildChoiceStep,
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
  selectAskedStep,
  selectQuestionFen,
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
