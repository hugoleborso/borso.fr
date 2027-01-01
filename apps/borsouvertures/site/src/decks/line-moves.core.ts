import { Chess } from 'chess.js';
import { derivePositionKey, type PositionKey } from '@domain/position-key.core';
import type { CardId } from '@domain/review-event.core';
import { isPersonalDeck } from '@/personal-deck/personal-deck.core';
import { listLineSteps, type PlayedLineStep } from './card.core';
import type { BuiltDeck, BuiltDeckLine, MoveCard } from './deck.utils';

export interface LineMove extends PlayedLineStep {
  cardId: CardId | null;
}

export type FindMoveCard = (deckId: string, positionKey: PositionKey) => MoveCard | null;

const PLIES_PER_FULL_MOVE = 2;
const POSITION_KEYS_BY_LINE = new WeakMap<BuiltDeckLine, readonly PositionKey[]>();

function isMoveCard(card: BuiltDeck['cards'][number]): card is MoveCard {
  return card.kind === 'move';
}

function listMoveCards(decks: readonly BuiltDeck[]): MoveCard[] {
  return decks.flatMap((deck) => deck.cards).filter(isMoveCard);
}

function indexByPosition(cards: readonly MoveCard[]): ReadonlyMap<PositionKey, MoveCard> {
  return new Map([...cards].reverse().map((card) => [card.positionKey, card]));
}

// @FollowsBlueprint core-projection
export function buildMoveCardFinder(decks: readonly BuiltDeck[]): FindMoveCard {
  const ownCards = new Map(decks.map((deck) => [deck.id, indexByPosition(listMoveCards([deck]))]));
  const contentCards = indexByPosition(
    listMoveCards(decks.filter((deck) => !isPersonalDeck(deck.id))),
  );
  return (deckId, positionKey) =>
    ownCards.get(deckId)?.get(positionKey) ?? contentCards.get(positionKey) ?? null;
}

function replayPositionKeys(line: BuiltDeckLine): readonly PositionKey[] {
  const game = new Chess();
  return line.movesUci.map((uci) => {
    const positionKey = derivePositionKey(game.fen());
    game.move(uci);
    return positionKey;
  });
}

export function listLinePositionKeys(line: BuiltDeckLine): readonly PositionKey[] {
  const known = POSITION_KEYS_BY_LINE.get(line);
  if (known !== undefined) return known;
  const positionKeys = replayPositionKeys(line);
  POSITION_KEYS_BY_LINE.set(line, positionKeys);
  return positionKeys;
}

export function listReaderPositionKeys({ side }: BuiltDeck, line: BuiltDeckLine): PositionKey[] {
  const readerTurn = side === 'white' ? 0 : 1;
  return listLinePositionKeys(line).filter(
    (_key, plyIndex) => plyIndex % PLIES_PER_FULL_MOVE === readerTurn,
  );
}

export function listLineMoves(
  deck: BuiltDeck,
  line: BuiltDeckLine,
  findMoveCard: FindMoveCard,
): LineMove[] {
  return listLineSteps(deck, line).map((step) => {
    const card =
      step.mover === deck.side ? findMoveCard(deck.id, derivePositionKey(step.fenBefore)) : null;
    return { ...step, cardId: card?.cardId ?? null };
  });
}
