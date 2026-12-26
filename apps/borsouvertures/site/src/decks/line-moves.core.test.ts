import { describe, expect, it } from 'vitest';
import { PERSONAL_DECK_ID_BY_SIDE } from '@/personal-deck/personal-deck.core';
import {
  buildExampleDeck,
  buildNameDeck,
  EXAMPLE_NAME_CARD,
  EXAMPLE_TRAP_CARD,
} from './deck.test-utils';
import type { BuiltDeck, BuiltDeckLine } from './deck.utils';
import {
  buildMoveCardFinder,
  listLineMoves,
  listLinePositionKeys,
  listReaderPositionKeys,
} from './line-moves.core';

const START_KEY = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
const AFTER_D4_KEY = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -';
const AFTER_D4_D5_KEY = 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -';

function buildShortLine(): BuiltDeckLine {
  return { name: 'Short', movesSan: ['d4', 'd5'], movesUci: ['d2d4', 'd7d5'] };
}

function withCardPrefix(deck: BuiltDeck, id: string): BuiltDeck {
  return {
    ...deck,
    id,
    cards: deck.cards.map((card) => ({ ...card, deckId: id, cardId: `${id}:${card.cardId}` })),
  };
}

// @FollowsBlueprint test-pure-unit
describe('listLinePositionKeys', () => {
  it('gives the position before each move, for both sides or for the reader alone', () => {
    const line = buildShortLine();
    const deck = buildExampleDeck();
    expect(listLinePositionKeys(line)).toEqual([START_KEY, AFTER_D4_KEY]);
    expect(listReaderPositionKeys(deck, line)).toEqual([AFTER_D4_KEY]);
    expect(listReaderPositionKeys({ ...deck, side: 'white' }, line)).toEqual([START_KEY]);
  });

  it('replays a line once, since a plan reads every line at each answer', () => {
    const line = buildShortLine();
    expect(listLinePositionKeys(line)).toBe(listLinePositionKeys(line));
  });
});

describe('buildMoveCardFinder', () => {
  it('prefers the deck of the line, then the first content deck that holds the position', () => {
    const own = withCardPrefix(buildExampleDeck(), 'own');
    const other = withCardPrefix(buildExampleDeck(), 'other');
    const empty = { ...own, id: 'empty', cards: [EXAMPLE_TRAP_CARD] };
    const find = buildMoveCardFinder([empty, other, own]);
    expect(find('own', AFTER_D4_KEY)?.deckId).toBe('own');
    expect(find('empty', AFTER_D4_KEY)?.deckId).toBe('other');
    expect(find('gone', AFTER_D4_KEY)?.deckId).toBe('other');
    expect(find('own', AFTER_D4_D5_KEY)).toBeNull();
  });

  it('finds a move card only, never the name card of the same position', () => {
    const find = buildMoveCardFinder([buildNameDeck([EXAMPLE_NAME_CARD])]);
    expect(find('own', EXAMPLE_NAME_CARD.positionKey)).toBeNull();
  });

  it('never lends the card of a personal line to a content deck', () => {
    const personal = withCardPrefix(buildExampleDeck(), PERSONAL_DECK_ID_BY_SIDE.black);
    const find = buildMoveCardFinder([personal]);
    expect(find('own', AFTER_D4_KEY)).toBeNull();
    expect(find(personal.id, AFTER_D4_KEY)?.deckId).toBe(personal.id);
  });
});

describe('listLineMoves', () => {
  it('ties each reader move to its card, and none to a move of the opponent', () => {
    const deck = buildExampleDeck();
    const [mainLine] = deck.lines;
    if (mainLine === undefined) throw new Error('the example has a main line');
    const cardIds = deck.cards.slice(0, 4).map((card) => card.cardId);
    const moves = listLineMoves(deck, mainLine, buildMoveCardFinder([deck]));
    expect(moves.map((move) => move.cardId)).toEqual(cardIds.flatMap((cardId) => [null, cardId]));
    expect(moves[1]).toMatchObject({ uci: 'd7d5', notation: '1...\u00a0d5', mover: 'black' });
  });

  it('gives no card to an opponent move that a deck of the other side teaches', () => {
    const deck = buildExampleDeck();
    const [card] = deck.cards;
    if (card?.kind !== 'move') throw new Error('the example deck starts with a move card');
    const whiteDeck: BuiltDeck = {
      ...deck,
      id: 'white',
      side: 'white',
      cards: [{ ...card, cardId: 'move:white', positionKey: START_KEY }],
    };
    const moves = listLineMoves(deck, buildShortLine(), buildMoveCardFinder([deck, whiteDeck]));
    expect(moves.map((move) => move.cardId)).toEqual([null, card.cardId]);
  });

  it('keeps a reader move that no card holds, with no card', () => {
    const deck = { ...buildExampleDeck(), cards: [] };
    const moves = listLineMoves(deck, buildShortLine(), buildMoveCardFinder([deck]));
    expect(moves.map((move) => move.cardId)).toEqual([null, null]);
  });
});
