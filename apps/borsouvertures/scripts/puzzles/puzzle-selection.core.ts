import { Chess } from 'chess.js';
import { uciFromSquare, uciPromotion, uciToSquare } from '../../site/src/openings/uciSquare.utils';
import {
  ENDGAME_THEMES,
  type EndgameTheme,
  type Puzzle,
  TACTIC_THEMES,
  type TacticTheme,
} from '../../site/src/training/puzzles/puzzle-document.core';
import type { PuzzleRow } from '../traps/puzzle-row.core';

export interface PuzzleCandidate extends Puzzle {
  plays: number;
}

export interface RatingBand {
  minimumRating: number;
  count: number;
}

export interface PuzzlePick {
  bands: readonly RatingBand[];
  rotation: readonly string[];
  isAccepted: (candidate: PuzzleCandidate) => boolean;
}

export const PUZZLE_LIMITS = {
  minimumPopularity: 90,
  minimumPlays: 1000,
  maximumRatingDeviation: 80,
  maximumReaderMoves: 4,
} as const;

export const RATING_BAND_WIDTH = 100;

const PLIES_PER_FULL_MOVE = 2;
const ENDGAME_TAG = 'endgame';
const MATE_TAG = 'mate';
const QUIET_MOVE_THEME: TacticTheme = 'quietMove';
const MATING_SAN_SUFFIX = '#';

const MATE_THEMES_MOST_TELLING_FIRST: readonly TacticTheme[] = [
  'smotheredMate',
  'backRankMate',
  'mateIn1',
  'mateIn2',
  'mateIn3',
];

const THEMES_A_THEME_IMPLIES: Partial<Record<TacticTheme, readonly TacticTheme[]>> = {
  doubleCheck: ['discoveredCheck', 'discoveredAttack'],
  discoveredCheck: ['discoveredAttack'],
};

const THEMES_AN_ENDGAME_LESSON_MAY_CARRY: ReadonlySet<TacticTheme> = new Set([
  QUIET_MOVE_THEME,
  'defensiveMove',
  'advancedPawn',
]);

const THEMES_MET_MOST_OFTEN: readonly TacticTheme[] = [
  'mateIn1',
  'mateIn2',
  'backRankMate',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'hangingPiece',
  'deflection',
  'defensiveMove',
];

const ENDGAMES_MET_MOST_OFTEN: readonly EndgameTheme[] = ['pawnEndgame', 'rookEndgame'];

export const TACTICS_ROTATION: readonly TacticTheme[] = [
  ...TACTIC_THEMES,
  ...THEMES_MET_MOST_OFTEN,
];
export const ENDGAMES_ROTATION: readonly EndgameTheme[] = [
  ...ENDGAME_THEMES,
  ...ENDGAMES_MET_MOST_OFTEN,
];

const FIRST_DENSE_RATING = 1000;
const FIRST_RATING_ABOVE_DENSE = 1700;
const LOWEST_RATING = 600;
const RATING_BAND_COUNT = 15;

export function buildRatingBands(counts: {
  below: number;
  dense: number;
  above: number;
}): RatingBand[] {
  return Array.from({ length: RATING_BAND_COUNT }, (_, index) => {
    const minimumRating = LOWEST_RATING + index * RATING_BAND_WIDTH;
    if (minimumRating < FIRST_DENSE_RATING) return { minimumRating, count: counts.below };
    if (minimumRating < FIRST_RATING_ABOVE_DENSE) return { minimumRating, count: counts.dense };
    return { minimumRating, count: counts.above };
  });
}

function findOnlyTheme(themes: readonly TacticTheme[]): TacticTheme | null {
  const [theme, ...others] = themes.filter(
    (candidate) => !themes.some((tag) => THEMES_A_THEME_IMPLIES[tag]?.includes(candidate) === true),
  );
  return theme === undefined || others.length > 0 ? null : theme;
}

export function findTacticTheme(tags: readonly string[]): TacticTheme | null {
  if (tags.includes(ENDGAME_TAG)) return null;
  if (tags.includes(MATE_TAG)) {
    if (tags.includes(QUIET_MOVE_THEME)) return null;
    return MATE_THEMES_MOST_TELLING_FIRST.find((theme) => tags.includes(theme)) ?? null;
  }
  return findOnlyTheme(TACTIC_THEMES.filter((theme) => tags.includes(theme)));
}

export function findEndgameTheme(tags: readonly string[]): EndgameTheme | null {
  const isAboutATactic = TACTIC_THEMES.some(
    (theme) => tags.includes(theme) && !THEMES_AN_ENDGAME_LESSON_MAY_CARRY.has(theme),
  );
  if (!tags.includes(ENDGAME_TAG) || isAboutATactic || tags.includes(MATE_TAG)) return null;
  return ENDGAME_THEMES.find((theme) => tags.includes(theme)) ?? null;
}

// @FollowsBlueprint core-decision
export function isWellTriedPuzzle(row: PuzzleRow): boolean {
  return (
    row.popularity >= PUZZLE_LIMITS.minimumPopularity &&
    row.plays >= PUZZLE_LIMITS.minimumPlays &&
    row.ratingDeviation <= PUZZLE_LIMITS.maximumRatingDeviation &&
    row.movesUci.length <= PUZZLE_LIMITS.maximumReaderMoves * PLIES_PER_FULL_MOVE
  );
}

export function buildPuzzleCandidate(row: PuzzleRow, theme: string): PuzzleCandidate {
  const { puzzleId, fen, movesUci, rating, plays } = row;
  return { puzzleId, fen, movesUci, rating, theme, plays };
}

function listMatesSan(game: Chess): string[] {
  return game.moves().filter((san) => san.endsWith(MATING_SAN_SUFFIX));
}

function playUci(game: Chess, uci: string): string | null {
  try {
    const promotion = uciPromotion(uci);
    return game.move({ from: uciFromSquare(uci), to: uciToSquare(uci), promotion }).san;
  } catch {
    return null;
  }
}

export function hasOneAnswer(puzzle: Puzzle): boolean {
  const game = new Chess(puzzle.fen);
  return puzzle.movesUci.every((uci, ply) => {
    const isReaderMove = ply % PLIES_PER_FULL_MOVE === 1;
    const matesSan = isReaderMove ? listMatesSan(game) : [];
    const playedSan = playUci(game, uci);
    return playedSan !== null && matesSan.every((mateSan) => mateSan === playedSan);
  });
}

function comparePlaysThenId(left: PuzzleCandidate, right: PuzzleCandidate): number {
  return right.plays - left.plays || left.puzzleId.localeCompare(right.puzzleId, 'en');
}

function pickBand(
  candidates: readonly PuzzleCandidate[],
  count: number,
  pick: PuzzlePick,
): PuzzleCandidate[] {
  const queueByTheme = new Map(
    pick.rotation.map((theme) => [
      theme,
      candidates
        .filter((candidate) => candidate.theme === theme)
        .toSorted(comparePlaysThenId)
        .values()
        .filter(pick.isAccepted),
    ]),
  );
  const picked: PuzzleCandidate[] = [];
  while (queueByTheme.size > 0) {
    for (const theme of pick.rotation) {
      if (picked.length === count) return picked;
      const next = queueByTheme.get(theme)?.next();
      if (next?.done === true) queueByTheme.delete(theme);
      if (next?.done === false) picked.push(next.value);
    }
  }
  return picked;
}

export function pickPuzzles(
  candidates: readonly PuzzleCandidate[],
  pick: PuzzlePick,
): PuzzleCandidate[] {
  return pick.bands.flatMap((band) => {
    const bandCandidates = candidates.filter(
      (candidate) =>
        candidate.rating >= band.minimumRating &&
        candidate.rating < band.minimumRating + RATING_BAND_WIDTH,
    );
    return pickBand(bandCandidates, band.count, pick).toSorted(
      (left, right) =>
        left.rating - right.rating || left.puzzleId.localeCompare(right.puzzleId, 'en'),
    );
  });
}

export function formatThemeCounts(label: string, puzzles: readonly Puzzle[]): string[] {
  const themes = [...new Set(puzzles.map((puzzle) => puzzle.theme))].toSorted();
  return [
    `[build-puzzles] ${label}: ${puzzles.length} puzzles`,
    ...themes.map(
      (theme) => `  ${theme}: ${puzzles.filter((puzzle) => puzzle.theme === theme).length}`,
    ),
  ];
}
