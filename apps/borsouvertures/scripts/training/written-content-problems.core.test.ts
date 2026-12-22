import { describe, expect, it } from 'vitest';
import {
  buildEndgameChoiceDocument,
  buildEndgameMoveDocument,
  buildPatternDocument,
  buildPatternDocuments,
  buildStrategyDocument,
  buildText,
  buildWordDocument,
  buildWordDocuments,
  START_FEN,
} from './written-content.test-utils';
import { readWrittenContent } from './written-content-problems.core';

const CHECKED_WAITING_KING_FEN = '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1';

function listStrategyProblems(overrides: Record<string, unknown>): string[] {
  return readWrittenContent({ strategy: [buildStrategyDocument(overrides)] }).problems;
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
    const reading = readWrittenContent({ strategy: [buildStrategyDocument({ rating: 100 })] });
    expect(reading.content).toEqual({});
    expect(reading.problems).toEqual(['strategy.0.rating: Too small: expected number to be >=600']);
  });

  it('refuses two entries under one id', () => {
    const entry = buildStrategyDocument();
    expect(readWrittenContent({ strategy: [entry, entry] }).problems).toEqual([
      'strategy: "open-centre" is used twice',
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
    expect(listStrategyProblems({ fen: CHECKED_WAITING_KING_FEN })).toEqual([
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
    const jump = { id: 'centre', text: buildText('Jump'), moveUci: 'e2e5' };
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
