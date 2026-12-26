import { describe, expect, it } from 'vitest';
import {
  buildReviewCard,
  findCard,
  findDeck,
  findIdea,
  formatMoveNotation,
  formatNumberedLine,
  hasMovesToPlay,
  isExpectedMove,
  isOnlyPieceWrong,
  listDeckCards,
  listLineSteps,
  listReviewCards,
  readAnswerMoveFacts,
  selectOpponentNotation,
} from './card.core';
import {
  buildExampleDeck,
  buildNameDeck,
  EXAMPLE_NAME_CARD,
  EXAMPLE_TRAP_CARD,
} from './deck.test-utils';
import type { BuiltDeck, Card, MoveCard } from './deck.utils';

const deck = buildExampleDeck();

function listMoveCards(cards: readonly Card[]): MoveCard[] {
  return cards.filter((card) => card.kind === 'move');
}

function getCard(bookMoveSan: string): MoveCard {
  const card = listMoveCards(deck.cards).find((candidate) => candidate.bookMoveSan === bookMoveSan);
  if (card === undefined) throw new Error(`no card plays ${bookMoveSan}`);
  return card;
}

const WHITE_DECK: BuiltDeck = {
  id: 'vienna-game',
  nameKey: 'decks.names.vienna-game',
  side: 'white',
  lines: [{ name: 'Main line', movesSan: ['e4', 'e5', 'Nc3'], movesUci: ['e2e4', 'e7e5', 'b1c3'] }],
  cards: [
    {
      kind: 'move',
      cardId: 'move:vienna-game:rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -',
      deckId: 'vienna-game',
      positionKey: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -',
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      opponentMoveUci: null,
      bookMoveUci: 'e2e4',
      bookMoveSan: 'e4',
      ideaPositionKey: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -',
    },
  ],
  ideas: [],
};

// @FollowsBlueprint test-pure-unit
describe('finding cards, decks and ideas', () => {
  it('lists the cards of every deck in deck order', () => {
    expect(
      listMoveCards(listDeckCards([deck, WHITE_DECK])).map((card) => card.bookMoveSan),
    ).toEqual(['d5', 'e5', 'd4', 'Nc6', 'Bb4+', 'dxe3', 'e4']);
    expect(listDeckCards([])).toEqual([]);
  });

  it('slips one name card in after every four deck cards, and the rest at the end', () => {
    const names = ['Ruy Lopez', 'Scotch Game', 'Italian Game'].map((openingName) => ({
      ...EXAMPLE_NAME_CARD,
      cardId: `name:${openingName}`,
      openingName,
    }));
    const order = listDeckCards([buildNameDeck(names), deck]).map((card) =>
      card.kind === 'name' ? card.openingName : card.cardId,
    );
    const moveIds = deck.cards.map((card) => card.cardId);
    expect(order).toEqual([
      ...moveIds.slice(0, 4),
      'Ruy Lopez',
      ...moveIds.slice(4),
      'Scotch Game',
      'Italian Game',
    ]);
  });

  it('slips in no name card where the name deck has run out', () => {
    const twoDecks = [deck, { ...deck, id: 'second' }, buildNameDeck([EXAMPLE_NAME_CARD])];
    const kinds = listDeckCards(twoDecks).map((card) => card.kind);
    expect(kinds).toEqual([
      ...Array.from({ length: 4 }, () => 'move'),
      'name',
      ...Array.from({ length: 8 }, () => 'move'),
    ]);
  });

  it('finds a card and a deck by id, or nothing', () => {
    const card = getCard('e5');
    expect(findCard(deck.cards, card.cardId)).toBe(card);
    expect(findCard(deck.cards, 'move:albin-countergambit:nowhere')).toBeNull();
    expect(findDeck([deck, WHITE_DECK], 'vienna-game')).toBe(WHITE_DECK);
    expect(findDeck([deck], 'vienna-game')).toBeNull();
  });

  it('finds the idea of a card by the position after its move', () => {
    expect(findIdea(deck, getCard('e5').ideaPositionKey)?.en).toBe('English idea 2.');
    expect(findIdea(deck, getCard('e5').positionKey)).toBeNull();
  });
});

describe('hasMovesToPlay', () => {
  it('is true for a deck of lines or of traps, and false for one that only asks names', () => {
    expect(hasMovesToPlay({ ...deck, cards: [] })).toBe(true);
    expect(hasMovesToPlay({ ...deck, lines: [], cards: [EXAMPLE_TRAP_CARD] })).toBe(true);
    expect(hasMovesToPlay(buildNameDeck([EXAMPLE_NAME_CARD]))).toBe(false);
    expect(hasMovesToPlay(buildNameDeck([]))).toBe(false);
  });
});

describe('isExpectedMove', () => {
  it('accepts the expected move, its two squares, and nothing else', () => {
    expect(isExpectedMove('e5d3', 'e5d3')).toBe(true);
    expect(isExpectedMove('e7e8q', 'e7e8')).toBe(true);
    expect(isExpectedMove('e7e8q', 'e7e')).toBe(false);
    expect(isExpectedMove('e5d3', 'e5')).toBe(false);
    expect(isExpectedMove('e5d3', 'e5c4')).toBe(false);
    expect(isExpectedMove('e5d3', 'e5d3q')).toBe(false);
    expect(isExpectedMove('f2g1n', 'f2g1n')).toBe(true);
    expect(isExpectedMove('f2g1q', 'f2g1n')).toBe(false);
  });
});

describe('isOnlyPieceWrong', () => {
  it('is true for a promotion on the expected squares to another piece only', () => {
    expect(isOnlyPieceWrong('f2g1n', 'f2g1q')).toBe(true);
    expect(isOnlyPieceWrong('f2g1n', 'f2g1n')).toBe(false);
    expect(isOnlyPieceWrong('f2g1n', 'f2f1q')).toBe(false);
    expect(isOnlyPieceWrong('f2g1n', 'e2g1q')).toBe(false);
  });
});

describe('notation', () => {
  it('numbers a white and a black move', () => {
    expect(formatMoveNotation(0, 'd4')).toBe('1.\u00a0d4');
    expect(formatMoveNotation(1, 'd5')).toBe('1...\u00a0d5');
    expect(formatMoveNotation(4, 'dxe5')).toBe('3.\u00a0dxe5');
    expect(formatMoveNotation(5, 'd4')).toBe('3...\u00a0d4');
  });

  it('numbers a whole line once per full move', () => {
    expect(formatNumberedLine(['d4', 'd5', 'c4', 'e5', 'dxe5'])).toBe(
      '1.\u00a0d4 d5 2.\u00a0c4 e5 3.\u00a0dxe5',
    );
    expect(formatNumberedLine([])).toBe('');
  });
});

describe('buildReviewCard and listReviewCards', () => {
  it('gathers a name card: its position, the moves to show and no step on the board', () => {
    const nameDeck = buildNameDeck([EXAMPLE_NAME_CARD]);
    expect(buildReviewCard(nameDeck, EXAMPLE_NAME_CARD)).toEqual({
      card: EXAMPLE_NAME_CARD,
      deckId: 'opening-names',
      deckNameKey: 'cards.name-deck',
      readerSide: 'white',
      idea: null,
      opponentMove: null,
      answerFen: EXAMPLE_NAME_CARD.fen,
      bookMoveNotation: '1.\u00a0e4 e5 2.\u00a0Nc3',
      steps: [],
    });
  });

  it('gathers a trap card: the opponent move, one step per reader move and the whole solution', () => {
    expect(buildReviewCard(deck, EXAMPLE_TRAP_CARD)).toEqual({
      card: EXAMPLE_TRAP_CARD,
      deckId: 'albin-countergambit',
      deckNameKey: 'decks.names.albin-countergambit',
      readerSide: 'black',
      idea: null,
      opponentMove: {
        fenBefore: EXAMPLE_TRAP_CARD.fen,
        side: 'white',
      },
      answerFen: 'r2qk1nr/ppp2pbp/6p1/8/1PPN4/P2P4/1B1N1PPP/R2bKB1R w KQkq - 0 11',
      bookMoveNotation: '9...\u00a0Nd3+ 10.\u00a0exd3 Bxd1',
      steps: [
        {
          fen: 'r2qk1nr/ppp2pbp/6p1/4n3/1PPN2b1/P7/1B1NPPPP/R2QKB1R b KQkq - 0 9',
          opponentNotation: '9.\u00a0Nxd4',
          moveUci: 'e5d3',
          answerFen: 'r2qk1nr/ppp2pbp/6p1/8/1PPN2b1/P2n4/1B1NPPPP/R2QKB1R w KQkq - 1 10',
        },
        {
          fen: 'r2qk1nr/ppp2pbp/6p1/8/1PPN2b1/P2P4/1B1N1PPP/R2QKB1R b KQkq - 0 10',
          opponentNotation: '10.\u00a0exd3',
          moveUci: 'g4d1',
          answerFen: 'r2qk1nr/ppp2pbp/6p1/8/1PPN4/P2P4/1B1N1PPP/R2bKB1R w KQkq - 0 11',
        },
      ],
    });
  });

  it('names the last move of the opponent on the board, and none while the opponent moves', () => {
    const trap = buildReviewCard(deck, EXAMPLE_TRAP_CARD);
    const [firstStep, lastStep] = trap.steps;
    const shownFens = [trap.card.fen, firstStep?.fen, firstStep?.answerFen, lastStep?.fen];
    expect(shownFens.map((fen) => selectOpponentNotation(trap, fen ?? ''))).toEqual([
      null,
      '9.\u00a0Nxd4',
      null,
      '10.\u00a0exd3',
    ]);
  });

  it('names Black as the opponent of a trap for White', () => {
    const whiteTrap = {
      ...EXAMPLE_TRAP_CARD,
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      opponentMoveUci: 'e7e5',
      solutionUci: ['g1f3', 'b8c6', 'f1c4'],
    };
    const reviewCard = buildReviewCard(WHITE_DECK, whiteTrap);
    expect(reviewCard.steps.map((step) => step.opponentNotation)).toEqual([
      '1...\u00a0e5',
      '2...\u00a0Nc6',
    ]);
    expect(reviewCard.opponentMove?.side).toBe('black');
    expect(reviewCard.bookMoveNotation).toBe('2.\u00a0Nf3 Nc6 3.\u00a0Bc4');
  });

  it('writes the promotion of a trap and plays it', () => {
    const promotion = {
      ...EXAMPLE_TRAP_CARD,
      fen: '4k3/8/8/8/8/8/3K1p2/6N1 w - - 0 7',
      opponentMoveUci: 'd2e2',
      solutionUci: ['f2g1n'],
    };
    const promoted = buildReviewCard(deck, promotion);
    expect(promoted.answerFen).toBe('4k3/8/8/8/8/8/4K3/6n1 w - - 0 8');
    expect(promoted.bookMoveNotation).toBe('7...\u00a0fxg1=N+');
  });

  it('keeps the order asked, and skips a move card and an id no deck holds', () => {
    const otherTrap = { ...EXAMPLE_TRAP_CARD, cardId: 'trap:other' };
    const trapDeck = { ...deck, cards: [getCard('d5'), EXAMPLE_TRAP_CARD, otherTrap] };
    const cardIds = ['trap:other', 'trap:gone', getCard('d5').cardId, EXAMPLE_TRAP_CARD.cardId];
    expect(
      listReviewCards([trapDeck], cardIds).map((reviewCard) => reviewCard.card.cardId),
    ).toEqual(['trap:other', EXAMPLE_TRAP_CARD.cardId]);
  });

  it('skips a card whose deck is not loaded', () => {
    const orphan: BuiltDeck = {
      ...WHITE_DECK,
      cards: [{ ...EXAMPLE_TRAP_CARD, deckId: 'gone' }],
    };
    expect(listReviewCards([orphan], [EXAMPLE_TRAP_CARD.cardId])).toEqual([]);
  });
});

describe('listLineSteps', () => {
  it('gives one step per ply, with the idea of each reader move only', () => {
    const [mainLine] = deck.lines;
    if (mainLine === undefined) throw new Error('the example has a main line');
    expect(
      listLineSteps(deck, mainLine).map((step) => [
        step.notation,
        step.mover,
        step.idea?.en ?? null,
      ]),
    ).toEqual([
      ['1.\u00a0d4', 'white', null],
      ['1...\u00a0d5', 'black', 'English idea 1.'],
      ['2.\u00a0c4', 'white', null],
      ['2...\u00a0e5', 'black', 'English idea 2.'],
      ['3.\u00a0dxe5', 'white', null],
      ['3...\u00a0d4', 'black', 'English idea 3.'],
      ['4.\u00a0Nf3', 'white', null],
      ['4...\u00a0Nc6', 'black', 'English idea 4.'],
    ]);
  });

  it('names the piece, its squares, the kind of move and the position after it', () => {
    const [mainLine] = deck.lines;
    if (mainLine === undefined) throw new Error('the example has a main line');
    const steps = listLineSteps(deck, mainLine);
    const capture = steps[4];
    const knightMove = steps[6];
    expect(capture).toMatchObject({
      plyIndex: 4,
      uci: 'd4e5',
      fenBefore: 'rnbqkbnr/ppp2ppp/8/3pp3/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
      fromSquare: 'd4',
      toSquare: 'e5',
      piece: 'wP',
      kind: 'capture',
      fen: 'rnbqkbnr/ppp2ppp/8/3pP3/2P5/8/PP2PPPP/RNBQKBNR b KQkq - 0 3',
    });
    expect(knightMove).toMatchObject({
      fromSquare: 'g1',
      toSquare: 'f3',
      piece: 'wN',
      kind: 'move',
    });
  });

  it('tells castling on either wing apart from a king move', () => {
    const castlingLine = {
      name: 'Castling',
      movesSan: ['e4', 'd5', 'Nf3', 'Qd6', 'Bc4', 'Bd7', 'O-O', 'Nc6', 'd3', 'O-O-O'],
      movesUci: ['e2e4', 'd7d5', 'g1f3', 'd8d6', 'f1c4', 'c8d7', 'e1g1', 'b8c6', 'd2d3', 'e8c8'],
    };
    const steps = listLineSteps(WHITE_DECK, castlingLine);
    expect(steps.map((step) => step.kind).slice(6)).toEqual([
      'castle-kingside',
      'move',
      'move',
      'castle-queenside',
    ]);
    expect(steps.map((step) => step.piece).slice(6)).toEqual(['wK', 'bN', 'wP', 'bK']);
    expect(steps.map((step) => step.piece).slice(1, 6)).toEqual(['bP', 'wN', 'bQ', 'wB', 'bB']);
    expect(steps.every((step) => step.idea === null || step.mover === 'white')).toBe(true);
  });

  it('falls back to the UCI move for a line that carries fewer SAN moves than UCI moves', () => {
    const shortOnSan = { name: 'Main line', movesSan: ['e4'], movesUci: ['e2e4', 'e7e5', 'b1c3'] };
    expect(listLineSteps(WHITE_DECK, shortOnSan).map((step) => step.notation)).toEqual([
      '1.\u00a0e4',
      '1...\u00a0e7e5',
      '2.\u00a0b1c3',
    ]);
  });

  it('gives no idea to a reader move whose idea is not written', () => {
    const [line] = WHITE_DECK.lines;
    if (line === undefined) throw new Error('the white deck has a line');
    expect(listLineSteps(WHITE_DECK, line).map((step) => [step.mover, step.idea])).toEqual([
      ['white', null],
      ['black', null],
      ['white', null],
    ]);
  });
});

describe('readAnswerMoveFacts', () => {
  it('reads the last reader move of a trap, the one the board draws', () => {
    expect(readAnswerMoveFacts(buildReviewCard(deck, EXAMPLE_TRAP_CARD))).toEqual({
      fromSquare: 'g4',
      toSquare: 'd1',
      piece: 'bB',
      kind: 'capture',
      mover: 'black',
    });
  });

  it('reads the only move of a trap won at once', () => {
    const oneMoveTrap = { ...EXAMPLE_TRAP_CARD, solutionUci: ['e5d3'] };
    expect(readAnswerMoveFacts(buildReviewCard(deck, oneMoveTrap))?.toSquare).toBe('d3');
  });

  it('reads nothing for a name card, which plays no move', () => {
    const nameDeck = buildNameDeck([EXAMPLE_NAME_CARD]);
    expect(readAnswerMoveFacts(buildReviewCard(nameDeck, EXAMPLE_NAME_CARD))).toBeNull();
  });
});
