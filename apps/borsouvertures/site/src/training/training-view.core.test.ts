import { describe, expect, it } from 'vitest';
import type { TextRef } from './training-card.types';
import {
  buildChoiceStep,
  buildHiddenMoves,
  buildMovesStep,
  buildSquaresStep,
  buildTrainingCard,
  say,
} from './training-machine.test-utils';
import type { TrainingSnapshot } from './training-machine.types';
import { INITIAL_SNAPSHOT } from './training-snapshot.core';
import {
  countRecalled,
  hasReachedComboTier,
  isPointsBurstShown,
  listAnswerArrows,
  listMeterBeads,
  listProgressMarks,
  listVerdictTexts,
  selectAnswerText,
  selectBoardMover,
  selectChoiceLayout,
  selectChoiceTone,
  selectComboTier,
  selectGoalPercent,
  selectMissedQuestion,
  selectPromptView,
  selectQuestionBoard,
  selectReaderSide,
  selectSessionPosition,
  selectShardCount,
  selectShownVerdict,
  selectSquareTones,
  selectSummaryTier,
  selectTrainingMark,
  selectTrainingText,
} from './training-view.core';

const BLACK_TO_MOVE = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

function snap(overrides: Partial<TrainingSnapshot>): TrainingSnapshot {
  return { ...INITIAL_SNAPSHOT, phase: 'asking', cardCount: 4, ...overrides };
}

function readKind(ref: TextRef): string {
  return ref.kind;
}

function readEnglish(ref: TextRef): string {
  return selectTrainingText(ref, 'en', (key) => key);
}

function readFrench(ref: TextRef): string {
  return selectTrainingText(ref, 'fr', (key) => key);
}

function translate(key: string, values: Record<string, string | number>): string {
  return `${key} ${JSON.stringify(values)}`;
}

const choiceCard = buildTrainingCard('choice');
const movesCard = buildTrainingCard('moves', { steps: [buildMovesStep()] });
const squaresCard = buildTrainingCard('squares', { steps: [buildSquaresStep()] });

// @FollowsBlueprint test-pure-unit
describe('selectTrainingText', () => {
  it('reads content in the language of the reader, and translates a key with its values', () => {
    expect(selectTrainingText(say('Fork', 'Fourchette'), 'fr', translate)).toBe('Fourchette');
    expect(selectTrainingText(say('Fork', 'Fourchette'), 'en', translate)).toBe('Fork');
    expect(selectTrainingText({ kind: 'key', key: 'tap' }, 'en', translate)).toBe('tap {}');
    expect(
      selectTrainingText({ kind: 'key', key: 'tap', values: { square: 'e4' } }, 'en', translate),
    ).toBe('tap {"square":"e4"}');
  });

  it('reads a value written in two languages in the language of the reader', () => {
    const ref: TextRef = {
      kind: 'key',
      key: 'found',
      values: { moves: { en: 'Ne7+', fr: 'Ce7+' }, count: 1 },
    };
    expect(selectTrainingText(ref, 'fr', translate)).toBe('found {"moves":"Ce7+","count":1}');
  });
});

describe('the progress of a session', () => {
  it('counts the card being asked, and never passes the last one', () => {
    expect(selectSessionPosition(snap({}))).toBe(1);
    expect(selectSessionPosition(snap({ outcomes: ['missed'] }))).toBe(2);
    expect(selectSessionPosition(snap({ outcomes: ['missed'], cardOutcome: 'missed' }))).toBe(1);
    expect(selectSessionPosition(snap({ cardCount: 2, outcomes: ['missed', 'recalled'] }))).toBe(2);
  });

  it('marks each card by its first answer', () => {
    expect(listProgressMarks(snap({ outcomes: ['missed', 'recalled'] }))).toEqual([
      'missed',
      'recalled',
      'current',
      'ahead',
    ]);
    expect(
      listProgressMarks(snap({ cardCount: 2, outcomes: ['missed'], cardOutcome: 'missed' })),
    ).toEqual(['missed', 'ahead']);
  });

  it('counts the recalled cards', () => {
    expect(countRecalled(snap({ outcomes: ['missed', 'recalled', 'recalled'] }))).toBe(2);
  });
});

describe('the tone of a choice', () => {
  it('is open before the answer, then right, wrong or faded', () => {
    expect(selectChoiceTone('attack', 'attack', snap({}))).toBe('open');
    const answered = snap({ stepOutcome: 'missed', chosenId: 'trade' });
    expect(selectChoiceTone('attack', 'attack', answered)).toBe('right');
    expect(selectChoiceTone('trade', 'attack', answered)).toBe('wrong');
    expect(selectChoiceTone('wait', 'attack', answered)).toBe('faded');
  });

  it('lays short labels in a grid and long ones in a list', () => {
    expect(selectChoiceLayout(['x'.repeat(48), 'y'])).toBe('grid');
    expect(selectChoiceLayout(['x'.repeat(49), 'y'])).toBe('list');
    expect(selectChoiceLayout(['x', 'y', 'z'])).toBe('list');
  });
});

describe('the tiers', () => {
  it('grow with the combo', () => {
    const combos = [0, 1, 2, 3, 4, 5, 9, 10, 11];
    expect(combos.map((combo) => selectComboTier(combo))).toEqual([
      'none',
      'none',
      'building',
      'warm',
      'warm',
      'hot',
      'hot',
      'blazing',
      'blazing',
    ]);
    expect(combos.map((combo) => selectShardCount(combo))).toEqual([
      14, 14, 16, 20, 20, 26, 26, 36, 36,
    ]);
    expect(combos.filter((combo) => hasReachedComboTier(combo))).toEqual([3, 5, 10]);
  });

  it('follow the recalled share', () => {
    expect(selectSummaryTier(5, 5)).toBe('perfect');
    expect(selectSummaryTier(3, 5)).toBe('good');
    expect(selectSummaryTier(2, 5)).toBe('practice');
  });

  it('turn the points of the day into a percentage that stops at 100', () => {
    expect(selectGoalPercent(33, 90)).toBe(37);
    expect(selectGoalPercent(130, 100)).toBe(100);
  });
});

describe('listMeterBeads', () => {
  it('fills one bead for each full tenth of the goal', () => {
    const readFilled = (percent: number) =>
      listMeterBeads(percent)
        .filter((bead) => bead.tone !== 'empty')
        .map((bead) => bead.id);
    expect(listMeterBeads(0).map((bead) => bead.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(readFilled(9)).toEqual([]);
    expect(readFilled(29)).toEqual(['bead-0', 'bead-1']);
    expect(readFilled(30)).toEqual(['bead-0', 'bead-1', 'bead-2']);
    expect(readFilled(100)).toHaveLength(10);
    expect(listMeterBeads(29).map((bead) => bead.tone)).toEqual([
      'filled',
      'last',
      ...Array.from({ length: 8 }, () => 'empty'),
    ]);
  });
});

describe('the mark on the board', () => {
  it('is absent before the answer and for a choice', () => {
    expect(selectTrainingMark(snap({ card: movesCard }))).toBeNull();
    expect(selectTrainingMark(snap({ stepOutcome: 'recalled' }))).toBeNull();
    expect(selectTrainingMark(snap({ card: choiceCard, stepOutcome: 'recalled' }))).toBeNull();
  });

  it('sits on the square played after a right move, and on the wrong move while it stands on the board', () => {
    expect(selectTrainingMark(snap({ card: movesCard, stepOutcome: 'recalled' }))).toEqual({
      tone: 'recalled',
      square: 'played',
    });
    const missed = snap({ card: movesCard, stepOutcome: 'missed', answerMoveUci: 'e2e8' });
    expect(selectTrainingMark(missed)).toBeNull();
    const wrong = { ...missed, answerMoveUci: null, wrongMoveUci: 'g2g3', isBoardMoving: true };
    expect(selectTrainingMark(wrong)).toEqual({ tone: 'missed', square: 'g3' });
    expect(selectTrainingMark({ ...wrong, isBoardMoving: false })).toBeNull();
    expect(selectTrainingMark({ ...wrong, wrongMoveUci: null })).toBeNull();
    expect(listAnswerArrows(missed)).toEqual(['e2e8']);
    expect(listAnswerArrows(snap({}))).toEqual([]);
  });

  it('draws the move that starts the plan only once the card is answered', () => {
    const card = buildTrainingCard('plan', { startingMoveUci: 'd7d5' });
    expect(listAnswerArrows(snap({ card }))).toEqual([]);
    expect(listAnswerArrows(snap({ card, stepOutcome: 'recalled' }))).toEqual([]);
    expect(listAnswerArrows(snap({ card, cardOutcome: 'recalled' }))).toEqual(['d7d5']);
    expect(listAnswerArrows(snap({ card, cardOutcome: 'missed' }))).toEqual(['d7d5']);
    expect(listAnswerArrows(snap({ card: choiceCard, cardOutcome: 'missed' }))).toEqual([]);
    expect(listAnswerArrows(snap({ cardOutcome: 'missed' }))).toEqual([]);
  });

  it('sits on the last square tapped', () => {
    const found = snap({ card: squaresCard, foundSquares: ['a3'], stepOutcome: 'recalled' });
    expect(selectTrainingMark(found)).toEqual({ tone: 'recalled', square: 'a3' });
    expect(selectTrainingMark({ ...found, foundSquares: ['a3', 'c3'] })).toEqual({
      tone: 'recalled',
      square: 'c3',
    });
    expect(selectTrainingMark({ ...found, stepOutcome: 'missed', wrongSquare: 'b3' })).toEqual({
      tone: 'missed',
      square: 'b3',
    });
  });

  it('waits for the last square before it marks one', () => {
    expect(selectTrainingMark(snap({ card: squaresCard, foundSquares: ['a3'] }))).toBeNull();
  });

  it('puts no mark on the board when he asks to see the squares, so none is hidden', () => {
    const shown = snap({ card: squaresCard, foundSquares: ['a3'], stepOutcome: 'missed' });
    expect(selectTrainingMark(shown)).toBeNull();
    expect(selectTrainingMark({ ...shown, foundSquares: [] })).toBeNull();
    expect(selectTrainingMark({ ...shown, foundSquares: [], stepOutcome: 'recalled' })).toBeNull();
  });
});

describe('selectSquareTones', () => {
  it('paints the squares found, then every answer and the wrong tap', () => {
    expect(selectSquareTones(snap({}))).toEqual({});
    expect(selectSquareTones(snap({ card: choiceCard }))).toEqual({});
    expect(selectSquareTones(snap({ card: choiceCard, stepOutcome: 'missed' }))).toEqual({});
    expect(selectSquareTones(snap({ card: squaresCard, foundSquares: ['c3'] }))).toEqual({
      c3: 'right',
    });
    expect(
      selectSquareTones(snap({ card: squaresCard, stepOutcome: 'missed', wrongSquare: 'b3' })),
    ).toEqual({ a3: 'right', c3: 'right', b3: 'wrong' });
  });
});

describe('the verdict', () => {
  it('says the right answer of each kind of step', () => {
    expect(selectAnswerText(choiceCard, buildChoiceStep(), readEnglish)).toBe('Attack');
    expect(selectAnswerText(squaresCard, buildSquaresStep(), readEnglish)).toBe('a3, c3');
    expect(selectAnswerText(movesCard, buildMovesStep(), readEnglish)).toBe('Re8+ Rxe8 Rxe8#');
    expect(
      selectAnswerText(movesCard, buildMovesStep(), (ref) =>
        selectTrainingText(ref, 'fr', translate),
      ),
    ).toBe('Te8+ Txe8 Txe8#');
  });

  it('gives the feedback of the step, and the explanation once the card is answered', () => {
    const card = buildTrainingCard('one', {
      steps: [buildChoiceStep({ feedback: say('Space') })],
      explanation: say('Because'),
    });
    expect(listVerdictTexts(snap({ card }), readEnglish)).toEqual(['Space']);
    expect(listVerdictTexts(snap({ card, cardOutcome: 'missed' }), readEnglish)).toEqual([
      'Space',
      'Because',
    ]);
    expect(listVerdictTexts(snap({ cardOutcome: 'missed' }), readEnglish)).toEqual([]);
  });

  it('stays away when the session moves on alone', () => {
    expect(selectShownVerdict(snap({}))).toBeNull();
    expect(selectShownVerdict(snap({ stepOutcome: 'missed' }))).toBe('missed');
    expect(selectShownVerdict(snap({ stepOutcome: 'recalled', isMovingOnAlone: true }))).toBeNull();
  });

  it('throws points only when some were won', () => {
    expect(isPointsBurstShown(snap({ gainedPoints: 0 }))).toBe(false);
    expect(isPointsBurstShown(snap({ gainedPoints: 1 }))).toBe(true);
  });
});

describe('the board of a card', () => {
  it('hands the reader the pieces while a move is asked, even while the opponent moves', () => {
    expect(selectBoardMover(snap({ card: movesCard }))).toBe('white');
    expect(selectBoardMover(snap({ card: movesCard, isBoardMoving: true }))).toBe('white');
    expect(selectBoardMover(snap({ card: movesCard, phase: 'answered' }))).toBe('none');
    expect(selectBoardMover(snap({ card: choiceCard }))).toBe('none');
    expect(selectBoardMover(snap({}))).toBe('none');
  });

  it('knows the side to play', () => {
    const board = {
      fen: BLACK_TO_MOVE,
      orientation: 'black',
      introMoveUci: null,
      arePiecesHidden: false,
    } as const;
    const card = buildTrainingCard('one', { board });
    expect(selectReaderSide(card)).toBe('black');
    expect(selectReaderSide(movesCard)).toBe('white');
    expect(selectQuestionBoard(card)).toEqual({ fen: BLACK_TO_MOVE, orientation: 'black' });
    expect(
      selectQuestionBoard(buildTrainingCard('one', { board: { ...board, arePiecesHidden: true } })),
    ).toBeNull();
    expect(selectQuestionBoard(buildTrainingCard('one', { board: null }))).toBeNull();
  });
});

describe('the prompt of a step', () => {
  const blackCard = buildTrainingCard('one', {
    board: {
      fen: BLACK_TO_MOVE,
      orientation: 'black',
      introMoveUci: null,
      arePiecesHidden: false,
    },
  });
  it('says only whose turn it is for a move with no question, and speaks a whole sentence', () => {
    const step = { ...buildMovesStep(), prompt: null };
    expect(selectPromptView(blackCard, step, readEnglish)).toEqual({
      hiddenMoves: null,
      text: null,
      spoken: 'training.turn.spoken-black',
      turnSide: 'black',
      size: 'regular',
    });
    expect(selectPromptView(movesCard, step, readEnglish)).toMatchObject({
      spoken: 'training.turn.spoken-white',
      turnSide: 'white',
    });
    expect(selectMissedQuestion(blackCard, step, readEnglish)).toBe('training.turn.black');
    expect(selectMissedQuestion(movesCard, step, readEnglish)).toBe('training.turn.white');
  });

  it('says whose turn it is beside a choice only when the position asks for it', () => {
    const step = { ...buildChoiceStep(), prompt: say('Who wins?', 'Qui gagne ?') };
    expect(selectPromptView(blackCard, step, readEnglish)).toMatchObject({
      text: 'Who wins?',
      spoken: null,
      turnSide: null,
    });
    expect(selectPromptView(blackCard, { ...step, isTurnShown: true }, readEnglish).turnSide).toBe(
      'black',
    );
    expect(selectPromptView(squaresCard, buildSquaresStep(), readEnglish).turnSide).toBeNull();
    expect(selectMissedQuestion(blackCard, step, readEnglish)).toBe('Who wins?');
  });

  it('keeps the moves to imagine apart from the question, in the notation of the language', () => {
    const step = buildSquaresStep({ hiddenMoves: buildHiddenMoves() });
    expect(selectPromptView(squaresCard, step, readEnglish)).toMatchObject({
      hiddenMoves: '2. Re8 Rxe8 3. Rxe8',
      text: 'Where does the knight go?',
    });
    expect(selectPromptView(squaresCard, step, readFrench).hiddenMoves).toBe('2. Te8 Txe8 3. Txe8');
  });

  it('writes the moves to imagine before a missed question', () => {
    const step = buildSquaresStep({ hiddenMoves: buildHiddenMoves() });
    expect(selectMissedQuestion(squaresCard, step, readEnglish)).toBe(
      '2. Re8 Rxe8 3. Rxe8. Where does the knight go?',
    );
  });

  it('reads the turn from the catalogue', () => {
    const step = { ...buildMovesStep(), prompt: null };
    expect(selectPromptView(movesCard, step, readKind).spoken).toBe('key');
    expect(selectMissedQuestion(movesCard, step, readKind)).toBe('key');
  });

  it('speaks the long sentence of a prompt that has one', () => {
    const prompt = { kind: 'key', key: 'short' } as const;
    const step = { ...buildSquaresStep(), prompt };
    expect(selectPromptView(squaresCard, step, readEnglish).spoken).toBeNull();
    expect(
      selectPromptView(
        squaresCard,
        { ...step, prompt: { ...prompt, spokenKey: 'long' } },
        readEnglish,
      ),
    ).toMatchObject({ text: 'short', spoken: 'long' });
  });

  it.each([
    ['a6', 'display'],
    ['O-O', 'display'],
    ['Fork', 'regular'],
    ['x'.repeat(48), 'regular'],
    ['x'.repeat(49), 'long'],
  ])('draws %s at the %s size', (text, size) => {
    const step = { ...buildSquaresStep(), prompt: say(text, text) };
    expect(selectPromptView(squaresCard, step, readEnglish).size).toBe(size);
  });
});
