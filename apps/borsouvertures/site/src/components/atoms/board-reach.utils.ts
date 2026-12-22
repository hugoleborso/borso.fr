import { locateCell } from './board-pointer.utils';

interface PieceStep {
  forward: number;
  sideways: number;
  isFromTheStart: boolean;
}

const KNIGHT_LEGS = 3;
const CASTLING_STEP = 2;
const FIRST_PAWN_STEP = 2;

const START_ROW_BY_PIECE: Readonly<Record<string, number>> = { wP: 6, bP: 1, wK: 7, bK: 0 };

function isStraight({ forward, sideways }: PieceStep): boolean {
  return forward === 0 || sideways === 0;
}

function isDiagonal({ forward, sideways }: PieceStep): boolean {
  return Math.abs(forward) === sideways;
}

// @FollowsBlueprint core-lookup-table
const REACH_RULE_BY_PIECE: Readonly<Record<string, (step: PieceStep) => boolean>> = {
  P: ({ forward, sideways, isFromTheStart }) =>
    (forward === 1 && sideways <= 1) ||
    (forward === FIRST_PAWN_STEP && sideways === 0 && isFromTheStart),
  N: ({ forward, sideways }) =>
    forward !== 0 && sideways !== 0 && Math.abs(forward) + sideways === KNIGHT_LEGS,
  B: isDiagonal,
  R: isStraight,
  Q: (step) => isStraight(step) || isDiagonal(step),
  K: ({ forward, sideways, isFromTheStart }) =>
    Math.max(Math.abs(forward), sideways) <= 1 ||
    (forward === 0 && sideways === CASTLING_STEP && isFromTheStart),
};

export function canPieceReach(pieceType: string, fromSquare: string, toSquare: string): boolean {
  const start = locateCell(fromSquare, 'white');
  const end = locateCell(toSquare, 'white');
  const rowsUp = start.row - end.row;
  const step: PieceStep = {
    forward: pieceType.startsWith('w') ? rowsUp : -rowsUp,
    sideways: Math.abs(end.column - start.column),
    isFromTheStart: START_ROW_BY_PIECE[pieceType] === start.row,
  };
  return fromSquare !== toSquare && REACH_RULE_BY_PIECE[pieceType.charAt(1)]?.(step) === true;
}
