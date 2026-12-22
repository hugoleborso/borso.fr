const BOARD_SIZE = 8;
const FILE_LETTERS = 'abcdefgh'.split('');
const RANKS_FROM_TOP = Array.from({ length: BOARD_SIZE }, (_, index) => BOARD_SIZE - index);
const EMPTY = '.';
const EMPTY_RUNS = /\.+/g;
const PARITIES = 2;
const KNIGHT_MOVE_AREA = 2;

export interface SquareGap {
  files: number;
  ranks: number;
}

export const ALL_SQUARES: readonly string[] = FILE_LETTERS.flatMap((file) =>
  RANKS_FROM_TOP.map((rank) => `${file}${String(rank)}`),
);

export function readFileNumber(square: string): number {
  return FILE_LETTERS.indexOf(square.charAt(0)) + 1;
}

export function readRankNumber(square: string): number {
  return Number(square.charAt(1));
}

function formatSquare(fileNumber: number, rankNumber: number): string {
  return `${String(FILE_LETTERS[fileNumber - 1])}${String(rankNumber)}`;
}

export function isDarkSquare(square: string): boolean {
  return readFileNumber(square) % PARITIES === readRankNumber(square) % PARITIES;
}

export function measureGap(departure: string, arrival: string): SquareGap {
  return {
    files: Math.abs(readFileNumber(departure) - readFileNumber(arrival)),
    ranks: Math.abs(readRankNumber(departure) - readRankNumber(arrival)),
  };
}

export function isKnightMove(departure: string, arrival: string): boolean {
  const { files, ranks } = measureGap(departure, arrival);
  return files * ranks === KNIGHT_MOVE_AREA;
}

export function isBishopMove(departure: string, arrival: string): boolean {
  const { files, ranks } = measureGap(departure, arrival);
  return files === ranks && files > 0;
}

export function measureDistanceFromEdge(square: string): number {
  const file = readFileNumber(square);
  const rank = readRankNumber(square);
  return Math.min(file - 1, BOARD_SIZE - file) + Math.min(rank - 1, BOARD_SIZE - rank);
}

export function listMirroredSquares(square: string): string[] {
  const file = readFileNumber(square);
  const rank = readRankNumber(square);
  const mirroredFile = BOARD_SIZE + 1 - file;
  const mirroredRank = BOARD_SIZE + 1 - rank;
  return [
    formatSquare(mirroredFile, rank),
    formatSquare(file, mirroredRank),
    formatSquare(mirroredFile, mirroredRank),
  ];
}

// @FollowsBlueprint core-serializer
export function formatSparsePlacement(pieceBySquare: Readonly<Record<string, string>>): string {
  return RANKS_FROM_TOP.map((rank) =>
    FILE_LETTERS.map((file) => pieceBySquare[`${file}${String(rank)}`] ?? EMPTY)
      .join('')
      .replace(EMPTY_RUNS, (run) => String(run.length)),
  ).join('/');
}
