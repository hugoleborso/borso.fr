import { uciToSquare } from '@/openings/uciSquare.utils';
import type { Side } from '@/state/persistedState.utils';
import { isPieceMovable, isWaitingForOpponent, type MovableSide } from './board-gesture.utils';
import { type BoardTarget, listLegalTargets, locateLanding } from './board-moves.utils';
import { canPieceReach } from './board-reach.utils';
import { readPieces } from './board-slides.utils';

export type PromotionPiece = 'q' | 'n' | 'r' | 'b';

export interface BoardMoveSquares {
  fromSquare: string;
  toSquare: string;
}

export interface BoardPointerState {
  fen: string;
  selectedSquare: string | null;
  pendingPromotion: BoardMoveSquares | null;
  queuedMove: BoardMoveSquares | null;
  markedSquares: readonly string[];
  rightPressSquare: string | null;
}

export interface BoardMoveRequest {
  uci: string;
  isCapture: boolean;
}

export interface BoardPointerStep {
  state: BoardPointerState;
  move: BoardMoveRequest | null;
}

export interface BoardLanding {
  square: string | null;
  isChoiceAsked: boolean;
}

const PROMOTION_LABEL_KEY_BY_PIECE = {
  q: 'board.promotion.queen',
  n: 'board.promotion.knight',
  r: 'board.promotion.rook',
  b: 'board.promotion.bishop',
} as const satisfies Record<PromotionPiece, string>;

export interface PromotionChoice {
  piece: PromotionPiece;
  labelKey: (typeof PROMOTION_LABEL_KEY_BY_PIECE)[PromotionPiece];
  pieceType: string;
  leftPercent: number;
  topPercent: number;
}

export interface FenTrail {
  previousFen: string | null;
  fen: string;
}

export const PROMOTION_PIECES: readonly PromotionPiece[] = ['q', 'n', 'r', 'b'];

const QUEUED_PROMOTION: PromotionPiece = 'q';
const NO_SQUARE = '';
const PLIES_PER_MOVE = 2;
const FILES = 'abcdefgh';
const SQUARES_PER_SIDE = 8;
const FULL_BOARD_PERCENT = 100;
const SQUARE_PERCENT = FULL_BOARD_PERCENT / SQUARES_PER_SIDE;
const WHITE_PROMOTION_RANK = '8';
const PROMOTION_PIECE_LETTER: Record<PromotionPiece, string> = {
  q: 'Q',
  n: 'N',
  r: 'R',
  b: 'B',
};

// @FollowsBlueprint utils-pure-module
export function buildBoardPointerState(fen: string): BoardPointerState {
  return {
    fen,
    selectedSquare: null,
    pendingPromotion: null,
    queuedMove: null,
    markedSquares: [],
    rightPressSquare: null,
  };
}

export function readPieceType(fen: string, square: string): string | null {
  return readPieces(fen).get(square) ?? null;
}

function isSamePieceMovable(
  state: BoardPointerState,
  fen: string,
  square: string,
  movableSide: MovableSide,
): boolean {
  const pieceType = readPieceType(fen, square);
  return (
    pieceType !== null &&
    pieceType === readPieceType(state.fen, square) &&
    isPieceMovable(pieceType, movableSide)
  );
}

function readPly(fen: string): number {
  const fields = fen.split(' ');
  return Number(fields.at(-1)) * PLIES_PER_MOVE + Number(fields[1] === 'b');
}

export function selectCurrentPointerState(
  state: BoardPointerState,
  { previousFen, fen }: FenTrail,
  movableSide: MovableSide,
): BoardPointerState {
  if (state.fen === fen) return state;
  const fresh = buildBoardPointerState(fen);
  if (state.fen !== previousFen) return fresh;
  const { selectedSquare, queuedMove } = state;
  const isTakenBack = readPly(fen) < readPly(state.fen);
  const isKept = (square: string | undefined | null): boolean =>
    isSamePieceMovable(state, fen, square ?? NO_SQUARE, movableSide);
  return {
    ...fresh,
    selectedSquare: isKept(selectedSquare) ? selectedSquare : null,
    queuedMove: isTakenBack || !isKept(queuedMove?.fromSquare) ? null : queuedMove,
  };
}

export function listSelectedTargets({ fen, selectedSquare }: BoardPointerState): BoardTarget[] {
  return listLegalTargets(fen, selectedSquare ?? NO_SQUARE);
}

export function listAimedSquares(
  state: BoardPointerState,
  fromSquare: string,
  movableSide: MovableSide,
): string[] {
  return isWaitingForOpponent(state.fen, movableSide)
    ? []
    : listLegalTargets(state.fen, fromSquare).map(({ square }) => square);
}

export function selectLanding(
  { state, move }: BoardPointerStep,
  isMoveAccepted: boolean,
): BoardLanding {
  const { pendingPromotion } = state;
  if (pendingPromotion !== null) return { square: pendingPromotion.toSquare, isChoiceAsked: true };
  const square = isMoveAccepted && move !== null ? uciToSquare(move.uci) : null;
  return { square, isChoiceAsked: false };
}

function stay(state: BoardPointerState): BoardPointerStep {
  return { state, move: null };
}

function select(state: BoardPointerState, square: string): BoardPointerStep {
  return stay({ ...state, selectedSquare: square, queuedMove: null, markedSquares: [] });
}

function clear(state: BoardPointerState): BoardPointerStep {
  return stay(buildBoardPointerState(state.fen));
}

function isCastlingAsked(
  state: BoardPointerState,
  square: string,
  movableSide: MovableSide,
): boolean {
  return (
    locateLanding(state.fen, state.selectedSquare ?? NO_SQUARE, square, movableSide) !== square
  );
}

function queueMove(
  state: BoardPointerState,
  fromSquare: string,
  toSquare: string,
): BoardPointerStep | null {
  const pieceType = readPieceType(state.fen, fromSquare);
  if (pieceType === null || !canPieceReach(pieceType, fromSquare, toSquare)) return null;
  return stay({ ...buildBoardPointerState(state.fen), queuedMove: { fromSquare, toSquare } });
}

function moveTo(
  state: BoardPointerState,
  fromSquare: string,
  aimedSquare: string,
  movableSide: MovableSide,
): BoardPointerStep | null {
  const toSquare = locateLanding(state.fen, fromSquare, aimedSquare, movableSide);
  if (isWaitingForOpponent(state.fen, movableSide)) return queueMove(state, fromSquare, toSquare);
  const target = listLegalTargets(state.fen, fromSquare).find((legal) => legal.square === toSquare);
  if (target === undefined) return null;
  if (target.isPromotion) {
    return stay({
      ...buildBoardPointerState(state.fen),
      selectedSquare: fromSquare,
      pendingPromotion: { fromSquare, toSquare },
    });
  }
  return {
    state: buildBoardPointerState(state.fen),
    move: { uci: `${fromSquare}${toSquare}`, isCapture: target.isCapture },
  };
}

export function selectPressState(
  state: BoardPointerState,
  square: string,
  movableSide: MovableSide,
): BoardPointerState {
  return isCastlingAsked(state, square, movableSide)
    ? state
    : selectDragStartState(state, square, movableSide);
}

export function selectTapStep(
  state: BoardPointerState,
  square: string,
  movableSide: MovableSide,
): BoardPointerStep {
  if (state.selectedSquare === square) return clear(state);
  const isAnotherPieceChosen =
    isPieceGrabbable(state.fen, square, movableSide) &&
    !isCastlingAsked(state, square, movableSide);
  if (isAnotherPieceChosen) return select(state, square);
  return moveTo(state, state.selectedSquare ?? NO_SQUARE, square, movableSide) ?? clear(state);
}

export function selectDragStartState(
  state: BoardPointerState,
  square: string,
  movableSide: MovableSide,
): BoardPointerState {
  const isOwnPiece = isPieceGrabbable(state.fen, square, movableSide);
  return isOwnPiece ? select(state, square).state : state;
}

export function followFen(trail: FenTrail, fen: string): FenTrail {
  return trail.fen === fen ? trail : { previousFen: trail.fen, fen };
}

export function selectDropStep(
  state: BoardPointerState,
  fromSquare: string,
  toSquare: string | null,
  movableSide: MovableSide,
): BoardPointerStep {
  if (toSquare === fromSquare) return select(state, fromSquare);
  return moveTo(state, fromSquare, toSquare ?? NO_SQUARE, movableSide) ?? clear(state);
}

export function selectQueuedStep(state: BoardPointerState): BoardPointerStep {
  const { queuedMove } = state;
  if (queuedMove === null) return clear(state);
  const target = listLegalTargets(state.fen, queuedMove.fromSquare).find(
    (legal) => legal.square === queuedMove.toSquare,
  );
  if (target === undefined) return clear(state);
  const promotion = target.isPromotion ? QUEUED_PROMOTION : '';
  return {
    state: buildBoardPointerState(state.fen),
    move: {
      uci: `${queuedMove.fromSquare}${queuedMove.toSquare}${promotion}`,
      isCapture: target.isCapture,
    },
  };
}

export function selectPromotionStep(
  state: BoardPointerState,
  piece: PromotionPiece,
): BoardPointerStep {
  const { pendingPromotion } = state;
  if (pendingPromotion === null) return clear(state);
  const target = listLegalTargets(state.fen, pendingPromotion.fromSquare).find(
    (legal) => legal.square === pendingPromotion.toSquare,
  );
  return {
    state: buildBoardPointerState(state.fen),
    move: {
      uci: `${pendingPromotion.fromSquare}${pendingPromotion.toSquare}${piece}`,
      isCapture: target?.isCapture === true,
    },
  };
}

export function selectRightPressState(state: BoardPointerState, square: string): BoardPointerState {
  return { ...state, rightPressSquare: square };
}

export function selectRightReleaseState(
  state: BoardPointerState,
  square: string,
): BoardPointerState {
  if (state.rightPressSquare !== square) return { ...state, rightPressSquare: null };
  const isMarked = state.markedSquares.includes(square);
  const markedSquares = isMarked
    ? state.markedSquares.filter((marked) => marked !== square)
    : [...state.markedSquares, square];
  return { ...state, selectedSquare: null, markedSquares, rightPressSquare: null };
}

export function listPromotionChoices(
  pendingPromotion: BoardMoveSquares | null,
  orientation: Side,
): PromotionChoice[] {
  if (pendingPromotion === null) return [];
  const { toSquare } = pendingPromotion;
  const fileIndex = FILES.indexOf(toSquare.charAt(0));
  const column = orientation === 'white' ? fileIndex : SQUARES_PER_SIDE - 1 - fileIndex;
  const isWhitePromoting = toSquare.charAt(1) === WHITE_PROMOTION_RANK;
  const colourLetter = isWhitePromoting ? 'w' : 'b';
  const isPromotionSquareOnTop = isWhitePromoting === (orientation === 'white');
  return PROMOTION_PIECES.map((piece, index) => ({
    piece,
    labelKey: PROMOTION_LABEL_KEY_BY_PIECE[piece],
    pieceType: `${colourLetter}${PROMOTION_PIECE_LETTER[piece]}`,
    leftPercent: column * SQUARE_PERCENT,
    topPercent: isPromotionSquareOnTop
      ? index * SQUARE_PERCENT
      : (SQUARES_PER_SIDE - 1 - index) * SQUARE_PERCENT,
  }));
}

export function listQueuedSquares({ queuedMove }: BoardPointerState): string[] {
  return queuedMove === null ? [] : [queuedMove.fromSquare, queuedMove.toSquare];
}

export function isQueuedMoveDue(state: BoardPointerState, movableSide: MovableSide): boolean {
  return state.queuedMove !== null && !isWaitingForOpponent(state.fen, movableSide);
}

export function isPieceGrabbable(fen: string, square: string, movableSide: MovableSide): boolean {
  return isPieceMovable(readPieceType(fen, square) ?? NO_SQUARE, movableSide);
}
