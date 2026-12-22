import type { Side } from '@/state/persistedState.utils';

const START_PLACEMENT = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const FILES = Array.from('abcdefgh');
const BOARD_WIDTH = 8;
const NO_FIELD = '-';
const EMPTY_RUN_PATTERN = /1+/g;
const DOUBLE_STEP = 2;
const FULL_MOVE_PLIES = 2;
const FROM_END = 2;
const TO_END = 4;

const CASTLING_ROOK_BY_KING_MOVE: Readonly<Record<string, readonly [string, string]>> = {
  Ke1g1: ['h1', 'f1'],
  Ke1c1: ['a1', 'd1'],
  ke8g8: ['h8', 'f8'],
  ke8c8: ['a8', 'd8'],
};

const CASTLING_RIGHTS_BY_HOME_SQUARE = [
  ['K', ['e1', 'h1']],
  ['Q', ['e1', 'a1']],
  ['k', ['e8', 'h8']],
  ['q', ['e8', 'a8']],
] as const;

type Placement = Map<string, string>;

function buildStartPlacement(): Placement {
  const placement: Placement = new Map();
  for (const [rowIndex, row] of START_PLACEMENT.split('/').entries()) {
    if (row === String(BOARD_WIDTH)) continue;
    for (const [fileIndex, piece] of Array.from(row).entries()) {
      placement.set(`${FILES[fileIndex]}${BOARD_WIDTH - rowIndex}`, piece);
    }
  }
  return placement;
}

function readPiece(placement: Placement, square: string): string {
  return String(placement.get(square));
}

function movePiece(placement: Placement, from: string, target: string, piece: string): void {
  placement.delete(from);
  placement.set(target, piece);
}

function isPawn(piece: string): boolean {
  return piece.toLowerCase() === 'p';
}

function selectEnPassantSquare(piece: string, from: string, target: string): string {
  const fromRank = Number(from.charAt(1));
  const toRank = Number(target.charAt(1));
  const isDoubleStep = isPawn(piece) && Math.abs(toRank - fromRank) === DOUBLE_STEP;
  return isDoubleStep ? `${from.charAt(0)}${(fromRank + toRank) / DOUBLE_STEP}` : NO_FIELD;
}

function promote(piece: string, promotion: string): string {
  return piece === piece.toUpperCase() ? promotion.toUpperCase() : promotion;
}

function playMove(placement: Placement, uci: string, enPassantSquare: string): string {
  const from = uci.slice(0, FROM_END);
  const target = uci.slice(FROM_END, TO_END);
  const promotion = uci.slice(TO_END);
  const piece = readPiece(placement, from);
  if (isPawn(piece) && target === enPassantSquare) {
    placement.delete(`${target.charAt(0)}${from.charAt(1)}`);
  }
  const rookMove = CASTLING_ROOK_BY_KING_MOVE[`${piece}${from}${target}`];
  if (rookMove !== undefined) {
    const [rookFrom, rookTo] = rookMove;
    movePiece(placement, rookFrom, rookTo, readPiece(placement, rookFrom));
  }
  movePiece(placement, from, target, promotion === '' ? piece : promote(piece, promotion));
  return selectEnPassantSquare(piece, from, target);
}

function writePlacement(placement: Placement): string {
  return Array.from({ length: BOARD_WIDTH }, (_unusedRow, rowIndex) =>
    FILES.map((file) => placement.get(`${file}${BOARD_WIDTH - rowIndex}`) ?? '1')
      .join('')
      .replaceAll(EMPTY_RUN_PATTERN, (run) => String(run.length)),
  ).join('/');
}

function writeCastlingRights(touchedSquares: ReadonlySet<string>): string {
  const rights = CASTLING_RIGHTS_BY_HOME_SQUARE.filter(([, homeSquares]) =>
    homeSquares.every((square) => !touchedSquares.has(square)),
  ).map(([right]) => right);
  return rights.length === 0 ? NO_FIELD : rights.join('');
}

export function selectSideOfPly(ply: number): Side {
  return ply % FULL_MOVE_PLIES === 0 ? 'white' : 'black';
}

// @FollowsBlueprint core-projection
export function replayMoves(movesUci: readonly string[]): string {
  const placement = buildStartPlacement();
  let enPassantSquare = NO_FIELD;
  for (const uci of movesUci) enPassantSquare = playMove(placement, uci, enPassantSquare);
  const touchedSquares = new Set(
    movesUci.flatMap((uci) => [uci.slice(0, FROM_END), uci.slice(FROM_END, TO_END)]),
  );
  return [
    writePlacement(placement),
    selectSideOfPly(movesUci.length).charAt(0),
    writeCastlingRights(touchedSquares),
    enPassantSquare,
    '0',
    String(Math.floor(movesUci.length / FULL_MOVE_PLIES) + 1),
  ].join(' ');
}
