import { uciToSquare } from '@/openings/uciSquare.utils';
import type { Side } from '@/state/persistedState.utils';
import { isPieceMovable, isWaitingForOpponent, type MovableSide } from './board-gesture.utils';
import { type BoardTarget, listLegalTargets, selectLandingSquare } from './board-moves.utils';
import { readBoardPlacement } from './board-placement.utils';
import { canPieceReach } from './board-reach.utils';

export type PromotionPiece = 'q' | 'n' | 'r' | 'b';

export interface PendingPromotion {
  fromSquare: string;
  toSquare: string;
}

export interface QueuedMove {
  fromSquare: string;
  toSquare: string;
}

export interface BoardPointerState {
  fen: string;
  selectedSquare: string | null;
  pendingPromotion: PendingPromotion | null;
  queuedMove: QueuedMove | null;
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
  return readBoardPlacement(fen, 'white').find((placed) => placed.square === square)?.piece ?? null;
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

export function selectCurrentPointerState(
  state: BoardPointerState,
  { previousFen, fen }: FenTrail,
  movableSide: MovableSide,
): BoardPointerState {
  if (state.fen === fen) return state;
  const fresh = buildBoardPointerState(fen);
  if (state.fen !== previousFen) return fresh;
  const { selectedSquare, queuedMove } = state;
  const isKept = (square: string | undefined | null): boolean =>
    isSamePieceMovable(state, fen, square ?? NO_SQUARE, movableSide);
  return {
    ...fresh,
    selectedSquare: isKept(selectedSquare) ? selectedSquare : null,
    queuedMove: isKept(queuedMove?.fromSquare) ? queuedMove : null,
  };
}

export function listSelectedTargets(
  state: BoardPointerState,
  movableSide: MovableSide,
): BoardTarget[] {
  const isAskedNow = !isWaitingForOpponent(state.fen, movableSide);
  return isAskedNow && state.selectedSquare !== null
    ? listLegalTargets(state.fen, state.selectedSquare)
    : [];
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
  if (isWaitingForOpponent(state.fen, movableSide)) {
    return queueMove(state, fromSquare, aimedSquare);
  }
  const toSquare = selectLandingSquare(state.fen, fromSquare, aimedSquare);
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
  const isCastlingAsked =
    state.selectedSquare !== null &&
    selectLandingSquare(state.fen, state.selectedSquare, square) !== square;
  return isCastlingAsked ? state : selectDragStartState(state, square, movableSide);
}

export function selectTapStep(
  state: BoardPointerState,
  square: string,
  movableSide: MovableSide,
): BoardPointerStep {
  if (state.selectedSquare === square) return clear(state);
  const isOwnPiece = isPieceGrabbable(state.fen, square, movableSide);
  const isAnotherPieceChosen = isOwnPiece && isWaitingForOpponent(state.fen, movableSide);
  if (isAnotherPieceChosen) return select(state, square);
  const step = moveTo(state, state.selectedSquare ?? NO_SQUARE, square, movableSide);
  if (step !== null) return step;
  return isOwnPiece ? select(state, square) : clear(state);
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
  const target = listLegalTargets(state.fen, queuedMove?.fromSquare ?? NO_SQUARE).find(
    (legal) => legal.square === queuedMove?.toSquare,
  );
  const cleared = buildBoardPointerState(state.fen);
  if (queuedMove === null || target === undefined) return stay(cleared);
  const promotion = target.isPromotion ? QUEUED_PROMOTION : '';
  return {
    state: cleared,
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
  pendingPromotion: PendingPromotion | null,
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
