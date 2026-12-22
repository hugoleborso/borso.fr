import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { formatPuzzle } from '../site/src/training/puzzles/puzzle-document.core';
import {
  findReflexPosition,
  formatReflexPosition,
  isWorthCounting,
  MAXIMUM_REFLEX_COUNT,
} from '../site/src/training/reflex/reflex-position.core';
import { DECK_CONTENT_ROOTS } from './decks/deck-folders.adapter';
import {
  buildPuzzleCandidate,
  buildRatingBands,
  ENDGAMES_ROTATION,
  findEndgameTheme,
  findTacticTheme,
  formatThemeCounts,
  hasOneAnswer,
  isWellTriedPuzzle,
  PUZZLE_LIMITS,
  type PuzzleCandidate,
  pickPuzzles,
  TACTICS_ROTATION,
} from './puzzles/puzzle-selection.core';
import { openPuzzleDump, type PuzzleDump } from './traps/puzzle-dump.adapter';
import { parsePuzzleRow } from './traps/puzzle-row.core';

const OUTPUT_FOLDER = path.resolve('site/public/training/puzzles');
const JSON_INDENT_SPACES = 2;
const TACTICS_BANDS = buildRatingBands({ below: 100, dense: 220, above: 115 });
const ENDGAMES_BANDS = buildRatingBands({ below: 25, dense: 56, above: 27 });
const REFLEX_BANDS = buildRatingBands({ below: 25, dense: 56, above: 27 });

const { values: options } = parseArgs({
  options: { dump: { type: 'string' }, 'dump-day': { type: 'string' } },
});

function openDump(): Promise<PuzzleDump> {
  const { dump: dumpPath, 'dump-day': dumpDay } = options;
  if (dumpPath === undefined) return openPuzzleDump();
  const headers = { 'last-modified': String(dumpDay) };
  return openPuzzleDump({
    fetchDump: () => Promise.resolve(new Response(readFileSync(dumpPath), { headers })),
  });
}

function writeDocument(name: string, filters: object, puzzles: string[]): void {
  const outputPath = path.join(OUTPUT_FOLDER, `${name}.json`);
  const document = { dumpLastModified: dump.lastModified, filters, puzzles };
  writeFileSync(outputPath, `${JSON.stringify(document, null, JSON_INDENT_SPACES)}\n`);
  execFileSync('oxfmt', [outputPath], { stdio: 'inherit' });
}

const trapsText = readFileSync(DECK_CONTENT_ROOTS.trapsPath, 'utf8');

function isNewPuzzleWithOneAnswer(puzzle: PuzzleCandidate): boolean {
  return !trapsText.includes(`"${puzzle.puzzleId}"`) && hasOneAnswer(puzzle);
}

const dump = await openDump();
const tacticCandidates: PuzzleCandidate[] = [];
const endgameCandidates: PuzzleCandidate[] = [];
for (const line of dump.lines) {
  const row = parsePuzzleRow(line);
  if (row === null || !isWellTriedPuzzle(row)) continue;
  const tacticTheme = findTacticTheme(row.themes);
  const endgameTheme = findEndgameTheme(row.themes);
  if (tacticTheme !== null) tacticCandidates.push(buildPuzzleCandidate(row, tacticTheme));
  if (endgameTheme !== null) endgameCandidates.push(buildPuzzleCandidate(row, endgameTheme));
}

const tactics = pickPuzzles(tacticCandidates, {
  bands: TACTICS_BANDS,
  rotation: TACTICS_ROTATION,
  isAccepted: isNewPuzzleWithOneAnswer,
});
const endgames = pickPuzzles(endgameCandidates, {
  bands: ENDGAMES_BANDS,
  rotation: ENDGAMES_ROTATION,
  isAccepted: isNewPuzzleWithOneAnswer,
});

const reflexPositionById = new Map(
  tactics
    .map((puzzle) => findReflexPosition(puzzle.puzzleId, puzzle.fen, String(puzzle.movesUci[0])))
    .filter((position) => position !== null)
    .filter((position) => isWorthCounting(position))
    .map((position) => [position.puzzleId, formatReflexPosition(position)]),
);
const reflexPuzzles = pickPuzzles(tactics, {
  bands: REFLEX_BANDS,
  rotation: TACTICS_ROTATION,
  isAccepted: (puzzle) => reflexPositionById.has(puzzle.puzzleId),
});

writeDocument(
  'tactics',
  { ...PUZZLE_LIMITS, bands: TACTICS_BANDS },
  tactics.map((puzzle) => formatPuzzle(puzzle)),
);
writeDocument(
  'endgames',
  { ...PUZZLE_LIMITS, bands: ENDGAMES_BANDS },
  endgames.map((puzzle) => formatPuzzle(puzzle)),
);
writeDocument(
  'reflex',
  { maximumCount: MAXIMUM_REFLEX_COUNT, bands: REFLEX_BANDS },
  reflexPuzzles.map((puzzle) => String(reflexPositionById.get(puzzle.puzzleId))),
);

console.log(`[build-puzzles] dump of ${dump.lastModified}`);
console.log(formatThemeCounts('tactics', tactics).join('\n'));
console.log(formatThemeCounts('endgames', endgames).join('\n'));
console.log(formatThemeCounts('reflex', reflexPuzzles).join('\n'));
