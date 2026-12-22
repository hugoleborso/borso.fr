import type { DecksDocumentFetch } from '@/decks/decks-load.utils';

export const TACTIC_THEMES = [
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'backRankMate',
  'smotheredMate',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'discoveredCheck',
  'doubleCheck',
  'hangingPiece',
  'trappedPiece',
  'deflection',
  'attraction',
  'capturingDefender',
  'interference',
  'intermezzo',
  'xRayAttack',
  'clearance',
  'sacrifice',
  'quietMove',
  'defensiveMove',
  'advancedPawn',
] as const;

export const ENDGAME_THEMES = [
  'zugzwang',
  'promotion',
  'pawnEndgame',
  'rookEndgame',
  'bishopEndgame',
  'knightEndgame',
  'queenEndgame',
  'queenRookEndgame',
] as const;

export type TacticTheme = (typeof TACTIC_THEMES)[number];
export type EndgameTheme = (typeof ENDGAME_THEMES)[number];

export interface Puzzle {
  puzzleId: string;
  fen: string;
  movesUci: string[];
  rating: number;
  theme: string;
}

const COLUMN_SEPARATOR = ',';
const MOVE_SEPARATOR = ' ';

export class PuzzleFileUnavailableError extends Error {
  readonly tags: { status: string; route: string };

  constructor(url: string, status: string) {
    super(`The puzzle file ${url} cannot be read (${status}).`);
    this.name = 'PuzzleFileUnavailableError';
    this.tags = { status, route: `GET ${url}` };
  }
}

export type PuzzleFileLoad =
  | { failure: null; texts: string[] }
  | { failure: PuzzleFileUnavailableError; isFailureReported: boolean };

// @FollowsBlueprint core-serializer
export function formatPuzzle(puzzle: Puzzle): string {
  return [
    puzzle.puzzleId,
    puzzle.fen,
    puzzle.movesUci.join(MOVE_SEPARATOR),
    puzzle.rating,
    puzzle.theme,
  ].join(COLUMN_SEPARATOR);
}

export function parsePuzzle(text: string): Puzzle {
  const [puzzleId, fen, moves, rating, theme] = text.split(COLUMN_SEPARATOR);
  return {
    puzzleId: String(puzzleId),
    fen: String(fen),
    movesUci: String(moves).split(MOVE_SEPARATOR),
    rating: Number(rating),
    theme: String(theme),
  };
}

function hasTextList(body: unknown): body is { puzzles: string[] } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'puzzles' in body &&
    Array.isArray(body.puzzles) &&
    body.puzzles.every((text) => typeof text === 'string')
  );
}

function buildFailedLoad(url: string, status: string, isFailureReported: boolean): PuzzleFileLoad {
  return { failure: new PuzzleFileUnavailableError(url, status), isFailureReported };
}

export function selectPuzzleFileLoad(url: string, fetched: DecksDocumentFetch): PuzzleFileLoad {
  if (fetched.status === 'unreachable') return buildFailedLoad(url, 'unreachable', false);
  if (fetched.status === 'refused') return buildFailedLoad(url, String(fetched.httpStatus), true);
  if (!hasTextList(fetched.body)) return buildFailedLoad(url, 'invalid', true);
  return { failure: null, texts: fetched.body.puzzles };
}
