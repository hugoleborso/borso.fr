import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';
import { derivePositionKey } from '@domain/position-key.core';
import type { CardId } from '@domain/review-event.core';
import { uciFromSquare, uciPromotion, uciToSquare } from '@/openings/uciSquare.utils';
import type { Side } from '@/state/persistedState.utils';
import { NO_BREAK_SPACE } from '@/training/openings/localized-notation.utils';
import type { BuiltDeck, BuiltDeckLine, Card, Idea, NameCard, TrapCard } from './deck.utils';

export type { Card };

export interface OpponentMove {
  fenBefore: string;
  side: Side;
}

export interface ReviewStep {
  fen: string;
  opponentNotation: string;
  moveUci: string;
  answerFen: string;
}

export interface ReviewCard {
  card: NameCard | TrapCard;
  deckId: string;
  deckNameKey: string;
  readerSide: Side;
  idea: Idea | null;
  opponentMove: OpponentMove | null;
  answerFen: string;
  bookMoveNotation: string;
  steps: ReviewStep[];
}

export type PieceCode =
  | 'wP'
  | 'wN'
  | 'wB'
  | 'wR'
  | 'wQ'
  | 'wK'
  | 'bP'
  | 'bN'
  | 'bB'
  | 'bR'
  | 'bQ'
  | 'bK';

export type LineMoveKind = 'move' | 'capture' | 'castle-kingside' | 'castle-queenside';

export interface MoveFacts {
  fromSquare: string;
  toSquare: string;
  piece: PieceCode;
  kind: LineMoveKind;
  mover: Side;
}

export interface LineStep extends MoveFacts {
  fen: string;
  notation: string;
  idea: Idea | null;
}

export interface PlayedLineStep extends LineStep {
  plyIndex: number;
  uci: string;
  fenBefore: string;
}

const PLIES_PER_FULL_MOVE = 2;
const SQUARE_PAIR_LENGTH = 4;
const SIDE_BY_TURN: Record<'w' | 'b', Side> = { w: 'white', b: 'black' };
const MOVE_SEPARATOR = ' ';
export const DECK_CARDS_PER_NAME_CARD = 4;

// @FollowsBlueprint core-projection
export function listDeckCards<DeckCard extends Card>(
  decks: readonly { cards: readonly DeckCard[] }[],
): DeckCard[] {
  const cards = decks.flatMap((deck) => deck.cards);
  const nameCards = cards.filter((card) => card.kind === 'name');
  const deckCards = cards.filter((card) => card.kind !== 'name');
  const mixed = deckCards.flatMap((card, index) => {
    const nameCard = nameCards[(index + 1) / DECK_CARDS_PER_NAME_CARD - 1];
    return nameCard === undefined ? [card] : [card, nameCard];
  });
  const mixedNameCardCount = Math.floor(deckCards.length / DECK_CARDS_PER_NAME_CARD);
  return [...mixed, ...nameCards.slice(mixedNameCardCount)];
}

export function findCard(cards: readonly Card[], cardId: CardId): Card | null {
  return cards.find((card) => card.cardId === cardId) ?? null;
}

export function findDeck(decks: readonly BuiltDeck[], deckId: string): BuiltDeck | null {
  return decks.find((deck) => deck.id === deckId) ?? null;
}

export function hasMovesToPlay({ lines, cards }: BuiltDeck): boolean {
  return lines.length > 0 || cards.some((card) => card.kind !== 'name');
}

export function findIdea(deck: BuiltDeck, positionKey: string): Idea | null {
  return deck.ideas.find((idea) => idea.positionKey === positionKey) ?? null;
}

export function isExpectedMove(expectedUci: string, uci: string): boolean {
  if (uci.length > SQUARE_PAIR_LENGTH) return uci === expectedUci;
  return uci.length === SQUARE_PAIR_LENGTH && expectedUci.startsWith(uci);
}

export function isOnlyPieceWrong(expectedUci: string, uci: string): boolean {
  const isSameSquares =
    expectedUci.slice(0, SQUARE_PAIR_LENGTH) === uci.slice(0, SQUARE_PAIR_LENGTH);
  return isSameSquares && !isExpectedMove(expectedUci, uci);
}

export function formatMoveNotation(plyIndex: number, san: string): string {
  const moveNumber = Math.floor(plyIndex / PLIES_PER_FULL_MOVE) + 1;
  const dots = plyIndex % PLIES_PER_FULL_MOVE === 0 ? '.' : '...';
  return `${moveNumber}${dots}${NO_BREAK_SPACE}${san}`;
}

export function formatNumberedLine(movesSan: readonly string[]): string {
  return movesSan
    .map((san, plyIndex) =>
      plyIndex % PLIES_PER_FULL_MOVE === 0 ? formatMoveNotation(plyIndex, san) : san,
    )
    .join(' ');
}

function applyUciMove(game: Chess, uci: string): Move {
  return game.move({
    from: uciFromSquare(uci),
    to: uciToSquare(uci),
    promotion: uciPromotion(uci),
  });
}

function applyUci(game: Chess, uci: string): string {
  return applyUciMove(game, uci).san;
}

function readFullMovePlyIndex(fen: string): number {
  const game = new Chess(fen);
  const sideOffset = game.turn() === 'w' ? 0 : 1;
  return (game.moveNumber() - 1) * PLIES_PER_FULL_MOVE + sideOffset;
}

function buildNameReviewCard(deck: BuiltDeck, card: NameCard): ReviewCard {
  return {
    card,
    deckId: deck.id,
    deckNameKey: deck.nameKey,
    readerSide: deck.side,
    idea: findIdea(deck, card.positionKey),
    opponentMove: null,
    answerFen: card.fen,
    bookMoveNotation: formatNumberedLine(card.movesSan),
    steps: [],
  };
}

function buildTrapReviewCard(deck: BuiltDeck, card: TrapCard): ReviewCard {
  const game = new Chess(card.fen);
  const opponentPlyIndex = readFullMovePlyIndex(card.fen);
  const opponentSide = SIDE_BY_TURN[game.turn()];
  const opponentSan = applyUci(game, card.opponentMoveUci);
  const steps: ReviewStep[] = [];
  const notations: string[] = [];
  let lastNotation = formatMoveNotation(opponentPlyIndex, opponentSan);
  for (const [index, uci] of card.solutionUci.entries()) {
    const fen = game.fen();
    const plyIndex = opponentPlyIndex + 1 + index;
    const san = applyUci(game, uci);
    const isReaderMove = index % PLIES_PER_FULL_MOVE === 0;
    const isNumbered = index === 0 || plyIndex % PLIES_PER_FULL_MOVE === 0;
    if (isReaderMove) {
      steps.push({ fen, opponentNotation: lastNotation, moveUci: uci, answerFen: game.fen() });
    }
    lastNotation = formatMoveNotation(plyIndex, san);
    notations.push(isNumbered ? formatMoveNotation(plyIndex, san) : san);
  }
  return {
    card,
    deckId: deck.id,
    deckNameKey: deck.nameKey,
    readerSide: deck.side,
    idea: null,
    opponentMove: {
      fenBefore: card.fen,
      side: opponentSide,
    },
    answerFen: game.fen(),
    bookMoveNotation: notations.join(MOVE_SEPARATOR),
    steps,
  };
}

export function buildReviewCard(deck: BuiltDeck, card: NameCard | TrapCard): ReviewCard {
  if (card.kind === 'name') return buildNameReviewCard(deck, card);
  return buildTrapReviewCard(deck, card);
}

export function listReviewCards(
  decks: readonly BuiltDeck[],
  cardIds: readonly CardId[],
): ReviewCard[] {
  const reviewCards: ReviewCard[] = [];
  for (const cardId of cardIds) {
    const card = findCard(listDeckCards(decks), cardId);
    if (card === null || card.kind === 'move') continue;
    const deck = findDeck(decks, card.deckId);
    if (deck === null) continue;
    reviewCards.push(buildReviewCard(deck, card));
  }
  return reviewCards;
}

const PIECE_CODE_BY_COLOR = {
  w: { p: 'wP', n: 'wN', b: 'wB', r: 'wR', q: 'wQ', k: 'wK' },
  b: { p: 'bP', n: 'bN', b: 'bB', r: 'bR', q: 'bQ', k: 'bK' },
} as const satisfies Record<Color, Record<PieceSymbol, PieceCode>>;

function selectLineMoveKind(move: Move): LineMoveKind {
  if (move.isKingsideCastle()) return 'castle-kingside';
  if (move.isQueensideCastle()) return 'castle-queenside';
  return move.isCapture() ? 'capture' : 'move';
}

function readMoveFacts(move: Move): MoveFacts {
  return {
    fromSquare: move.from,
    toSquare: move.to,
    piece: PIECE_CODE_BY_COLOR[move.color][move.piece],
    kind: selectLineMoveKind(move),
    mover: SIDE_BY_TURN[move.color],
  };
}

export function listLineSteps(deck: BuiltDeck, line: BuiltDeckLine): PlayedLineStep[] {
  const game = new Chess();
  return line.movesUci.map((uci, plyIndex) => {
    const move = applyUciMove(game, uci);
    return {
      ...readMoveFacts(move),
      plyIndex,
      uci,
      fenBefore: move.before,
      fen: move.after,
      notation: formatMoveNotation(plyIndex, line.movesSan[plyIndex] ?? uci),
      idea: findIdea(deck, derivePositionKey(move.after)),
    };
  });
}

export function selectOpponentNotation({ steps }: ReviewCard, fen: string): string | null {
  return steps.find((step) => step.fen === fen)?.opponentNotation ?? null;
}

export function readAnswerMoveFacts(reviewCard: ReviewCard): MoveFacts | null {
  const lastStep = reviewCard.steps.at(-1);
  if (lastStep === undefined) return null;
  return readMoveFacts(applyUciMove(new Chess(lastStep.fen), lastStep.moveUci));
}
