import { describe, expect, it } from 'vitest';
import {
  buildEndgameChoiceDocument,
  buildEndgameMoveDocument,
  buildPatternDocument,
  buildPatternDocuments,
  buildPlanDocuments,
  buildStrategyDocument,
  buildText,
  buildWordDocument,
  buildWordDocuments,
  START_FEN,
} from './written-content.test-utils';
import { readWrittenContent, TWIN_PLANS } from './written-content-problems.core';

const CHECKED_WAITING_KING_FEN = '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1';

function listStrategyProblems(overrides: Record<string, unknown>): string[] {
  return readWrittenContent({
    plans: buildPlanDocuments(),
    strategy: [buildStrategyDocument(overrides)],
  }).problems;
}

function describeGiveaway(text: string): string {
  return `strategy: open-centre: "${text}" gives the starting move away`;
}

function listPatternProblems(overrides: Record<string, unknown>): string[] {
  const [, ...others] = buildPatternDocuments();
  return readWrittenContent({ patterns: [buildPatternDocument('isolated', overrides), ...others] })
    .problems;
}

function listWordProblems(overrides: Record<string, unknown>): string[] {
  const [, ...others] = buildWordDocuments();
  return readWrittenContent({ words: [buildWordDocument('pin', overrides), ...others] }).problems;
}

// @FollowsBlueprint test-pure-unit
describe('readWrittenContent', () => {
  it('finds no problem in sound content and hands it over', () => {
    const documents = {
      plans: buildPlanDocuments(),
      strategy: [buildStrategyDocument()],
      patterns: buildPatternDocuments(),
      words: [
        buildWordDocument('pin', {
          example: { fen: START_FEN, orientation: 'white', highlight: ['e4', 'd5'] },
        }),
        ...buildWordDocuments().slice(1),
      ],
      endgames: [
        buildEndgameChoiceDocument(),
        buildEndgameMoveDocument({ acceptedFirstMovesUci: ['a7a8q', 'a7a8r'] }),
      ],
    };
    expect(readWrittenContent(documents)).toEqual({ content: documents, problems: [] });
  });

  it('needs no accepted first move beside the solution', () => {
    expect(readWrittenContent({ endgames: [buildEndgameMoveDocument()] }).problems).toEqual([]);
  });

  it('names the place of a shape it cannot read', () => {
    const reading = readWrittenContent({
      plans: buildPlanDocuments(),
      strategy: [buildStrategyDocument({ rating: 100 })],
    });
    expect(reading.content).toEqual({});
    expect(reading.problems).toEqual(['strategy.0.rating: Too small: expected number to be >=600']);
  });

  it('refuses two entries under one id', () => {
    const entry = buildStrategyDocument();
    const plans = buildPlanDocuments();
    expect(readWrittenContent({ plans, strategy: [entry, entry] }).problems).toEqual([
      'strategy: "open-centre" is used twice',
    ]);
    expect(readWrittenContent({ plans: [...plans, ...plans.slice(0, 1)] }).problems).toEqual([
      'plans: "centre" is used twice',
    ]);
  });
});

describe('the problems of a strategy card', () => {
  it('are a position that is not legal', () => {
    expect(listStrategyProblems({ fen: 'nothing' })).toEqual([
      'strategy: open-centre: "nothing" is not a legal position',
    ]);
  });

  it('are a side that just moved and stands in check, whichever it is', () => {
    const explanation = buildText('Qe4 or De4.');
    expect(listStrategyProblems({ fen: CHECKED_WAITING_KING_FEN, explanation })).toEqual([
      `strategy: open-centre: "${CHECKED_WAITING_KING_FEN}" leaves the side that just moved in check`,
    ]);
    const whiteInCheck = '4k3/4q3/8/8/8/8/8/4K3 b - - 0 1';
    expect(listStrategyProblems({ fen: whiteInCheck })).toEqual([
      `strategy: open-centre: "${whiteInCheck}" leaves the side that just moved in check`,
    ]);
  });

  it('are a move that cannot be played', () => {
    const { plans } = buildStrategyDocument();
    const [, ...others] = plans;
    const jump = { id: 'centre', moveUci: 'e2e5' };
    expect(listStrategyProblems({ plans: [jump, ...others] })).toEqual([
      'strategy: open-centre: "e2e5" is not a legal move',
    ]);
  });

  it('are an answer that is not offered and a choice listed twice', () => {
    expect(listStrategyProblems({ planAnswerId: 'castle', reasonAnswerId: 'luck' })).toEqual([
      'strategy: open-centre: the answer "castle" is not among the choices',
      'strategy: open-centre: the answer "luck" is not among the choices',
    ]);
    const { reasons } = buildStrategyDocument();
    expect(listStrategyProblems({ reasons: [...reasons, reasons[0]] })).toEqual([
      'strategy: open-centre: "space" is used twice',
    ]);
  });

  it.each(TWIN_PLANS)('are the plans "%s" and "%s" side by side', (first, second) => {
    const ids = ['centre', first, second];
    const listProblems = (offeredIds: readonly string[]) =>
      readWrittenContent({
        plans: ids.map((id) => ({ id, label: buildText('Aim') })),
        strategy: [
          buildStrategyDocument({ plans: offeredIds.map((id) => ({ id, moveUci: 'e2e4' })) }),
        ],
      }).problems;
    expect(listProblems(ids)).toEqual([
      `strategy: open-centre: "${first}" and "${second}" are the same aim`,
    ]);
    expect(listProblems(['centre', first, first])).toEqual([
      `strategy: open-centre: "${first}" is used twice`,
    ]);
  });

  it('are a question, a feedback or a reason that gives the starting move away', () => {
    const { reasons } = buildStrategyDocument();
    expect(listStrategyProblems({ question: { en: 'Is e4 good?', fr: 'Et ensuite ?' } })).toEqual([
      describeGiveaway('Is e4 good?'),
    ]);
    expect(listStrategyProblems({ planFeedback: { en: 'Yes.', fr: 'Oui, e4.' } })).toEqual([
      describeGiveaway('Oui, e4.'),
    ]);
    const [first, ...others] = reasons;
    const spoken = { ...first, text: { en: 'It holds e4.', fr: 'Oui.' } };
    expect(listStrategyProblems({ reasons: [spoken, ...others] })).toEqual([
      describeGiveaway('It holds e4.'),
    ]);
  });

  it('are a move named by its letters, in either language, and a silent explanation', () => {
    const castle = {
      fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1',
      plans: [
        { id: 'centre', moveUci: 'e1g1' },
        { id: 'edge', moveUci: 'h1h2' },
        { id: 'hook', moveUci: 'h1h3' },
      ],
    };
    const explanation = buildText('O-O hides the king.');
    expect(listStrategyProblems({ ...castle, explanation })).toEqual([]);
    expect(
      listStrategyProblems({ ...castle, explanation, question: buildText('Is O-O good?') }),
    ).toHaveLength(2);
    expect(listStrategyProblems({ ...castle, planAnswerId: 'edge' })).toEqual([
      'strategy: open-centre: the explanation does not name Rh2',
      'strategy: open-centre: the explanation does not name Th2',
    ]);
  });

  it('are not a starting move named without its check or mate sign', () => {
    const plans = [
      { id: 'centre', moveUci: 'h1h8' },
      { id: 'edge', moveUci: 'h1h2' },
      { id: 'hook', moveUci: 'h1h3' },
    ];
    const explanation = { en: 'Rh8 comes first.', fr: 'Th8 vient en premier.' };
    const check = '4k3/8/8/8/8/8/8/4K2R w - - 0 1';
    const mate = '4k3/R7/8/8/8/8/8/4K2R w - - 0 1';
    expect(listStrategyProblems({ fen: check, plans, explanation })).toEqual([]);
    expect(listStrategyProblems({ fen: mate, plans, explanation })).toEqual([]);
  });

  it('are an id a card cannot carry', () => {
    expect(listStrategyProblems({ id: 'open centre' })).toEqual([
      'strategy: open centre: "open centre" cannot be part of a card id',
    ]);
  });
});

describe('the problems of a position type', () => {
  const position = { id: 'one', fen: START_FEN, orientation: 'white' };

  it('are a position listed twice, not legal, or whose id no card can carry', () => {
    expect(listPatternProblems({ positions: [position, { ...position, fen: 'nothing' }] })).toEqual(
      [
        'patterns: isolated: "one" is used twice',
        'patterns: isolated: "nothing" is not a legal position',
      ],
    );
    expect(listPatternProblems({ positions: [position, { ...position, id: 'two!' }] })).toEqual([
      'patterns: isolated: "isolated-two!" cannot be part of a card id',
    ]);
  });

  it('are another type nobody wrote, and too few wrong names left', () => {
    expect(
      listPatternProblems({
        positions: [position, { ...position, id: 'two', alsoShows: ['hedgehog', 'wall'] }],
      }),
    ).toEqual([
      'patterns: isolated: "wall" names no entry',
      'patterns: isolated: "two" leaves fewer than 3 wrong names',
    ]);
  });
});

describe('the problems of a word', () => {
  it('are a distractor that is unknown, repeated or the word itself', () => {
    expect(listWordProblems({ distractorIds: ['fork', 'skewer', 'gambit'] })).toEqual([
      'words: pin: "gambit" names no entry',
    ]);
    expect(listWordProblems({ distractorIds: ['fork', 'skewer', 'pin'] })).toEqual([
      'words: pin: "pin" is used twice',
    ]);
  });

  it('are an example that is not legal or lights something that is not a square', () => {
    const example = { fen: 'nothing', orientation: 'white', highlight: ['e4', 'z9'] };
    expect(listWordProblems({ example })).toEqual([
      'words: pin: "nothing" is not a legal position',
      'words: pin: "z9" is not a square',
    ]);
  });

  it('are an id a card cannot carry', () => {
    const words = [
      ...buildWordDocuments(),
      buildWordDocument('en passant', { distractorIds: ['pin', 'fork', 'skewer'] }),
    ];
    expect(readWrittenContent({ words }).problems).toEqual([
      'words: en passant: "en passant" cannot be part of a card id',
    ]);
  });
});

describe('the problems of an endgame lesson', () => {
  it('are an answer that is not offered, a position that is not legal and a bad id', () => {
    const lesson = buildEndgameChoiceDocument({ id: 'who?', answerId: 'nobody', fen: 'nothing' });
    expect(readWrittenContent({ endgames: [lesson] }).problems).toEqual([
      'endgames: who?: "who?" cannot be part of a card id',
      'endgames: who?: the answer "nobody" is not among the choices',
      'endgames: who?: "nothing" is not a legal position',
    ]);
  });

  it('are a solution or a first move that cannot be played', () => {
    const lesson = buildEndgameMoveDocument({
      id: 'promote!',
      solutionUci: ['a7a8q', 'h7h5'],
      acceptedFirstMovesUci: ['a1a3'],
    });
    expect(readWrittenContent({ endgames: [lesson] }).problems).toEqual([
      'endgames: promote!: "promote!" cannot be part of a card id',
      'endgames: promote!: "h7h5" is not a legal move',
      'endgames: promote!: "a1a3" is not a legal move',
    ]);
  });
});
