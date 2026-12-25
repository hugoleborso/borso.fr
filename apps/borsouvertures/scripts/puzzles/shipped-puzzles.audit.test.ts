import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import english from '../../site/src/i18n/en.json';
import french from '../../site/src/i18n/fr.json';
import {
  ENDGAME_THEMES,
  parsePuzzle,
  type Puzzle,
  selectPuzzleFileLoad,
  TACTIC_THEMES,
} from '../../site/src/training/puzzles/puzzle-document.core';
import {
  findReflexPosition,
  formatReflexPosition,
  isWorthCounting,
  parseReflexPosition,
} from '../../site/src/training/reflex/reflex-position.core';
import { hasOneAnswer } from './puzzle-selection.core';

const PUZZLE_FOLDER = path.resolve('site/public/training/puzzles');
const TRAPS_PATH = path.resolve('content/traps.json');
const MAXIMUM_TOTAL_BYTES = 500_000;

function readTexts(name: string): string[] {
  const body: unknown = JSON.parse(readFileSync(path.join(PUZZLE_FOLDER, name), 'utf8'));
  const load = selectPuzzleFileLoad(name, { status: 'arrived', body });
  if (load.failure !== null) throw load.failure;
  return load.texts;
}

function readPuzzles(name: string): Puzzle[] {
  return readTexts(name).map((text) => parsePuzzle(text));
}

function isEachThemeAmong(name: string, themes: readonly string[]): boolean {
  return readPuzzles(name).every((puzzle) => themes.includes(puzzle.theme));
}

function listDuplicates(ids: readonly string[]): string[] {
  return ids.filter((id, index) => ids.indexOf(id) !== index);
}

// @FollowsBlueprint test-artifact-audit
describe('the shipped puzzles', () => {
  it.each([
    ...TACTIC_THEMES.map((theme) => ({ name: 'tactics.json', theme })),
    ...ENDGAME_THEMES.map((theme) => ({ name: 'endgames.json', theme })),
  ])(
    'replays every $theme line of $name, with one answer each time the reader moves',
    ({ name, theme }) => {
      const puzzles = readPuzzles(name).filter((puzzle) => puzzle.theme === theme);
      expect(puzzles.length).toBeGreaterThan(0);
      expect(puzzles.filter((puzzle) => !hasOneAnswer(puzzle))).toEqual([]);
      expect(puzzles.filter((puzzle) => ![2, 4, 6, 8].includes(puzzle.movesUci.length))).toEqual(
        [],
      );
    },
  );

  it('files every puzzle of a file under one of the themes that file teaches', () => {
    expect(isEachThemeAmong('tactics.json', TACTIC_THEMES)).toBe(true);
    expect(isEachThemeAmong('endgames.json', ENDGAME_THEMES)).toBe(true);
  });

  it('ships no puzzle twice, and none a deck already asks as a trap', () => {
    const puzzleIds = [...readPuzzles('tactics.json'), ...readPuzzles('endgames.json')].map(
      (puzzle) => puzzle.puzzleId,
    );
    const trapsText = readFileSync(TRAPS_PATH, 'utf8');
    expect(listDuplicates(puzzleIds)).toEqual([]);
    expect(puzzleIds.filter((puzzleId) => trapsText.includes(`"${puzzleId}"`))).toEqual([]);
  });

  it('explains every theme in both languages, and ships only those themes', () => {
    const themes = [...TACTIC_THEMES, ...ENDGAME_THEMES].toSorted();
    expect(Object.keys(english.puzzles.theme).toSorted()).toEqual(themes);
    expect(Object.keys(french.puzzles.theme).toSorted()).toEqual(themes);
    const shippedThemes = new Set(
      [...readPuzzles('tactics.json'), ...readPuzzles('endgames.json')].map(
        (puzzle) => puzzle.theme,
      ),
    );
    expect([...shippedThemes].toSorted()).toEqual(themes);
  });

  it('counts the checks, the captures and the pieces in danger right', () => {
    const tacticById = new Map(
      readPuzzles('tactics.json').map((puzzle) => [puzzle.puzzleId, puzzle]),
    );
    const texts = readTexts('reflex.json');
    const recountedTexts = texts
      .map((text) => tacticById.get(parseReflexPosition(text).puzzleId))
      .filter((puzzle) => puzzle !== undefined)
      .map((puzzle) => findReflexPosition(puzzle.puzzleId, puzzle.fen, String(puzzle.movesUci[0])))
      .filter((position) => position !== null)
      .filter((position) => isWorthCounting(position))
      .map((position) => formatReflexPosition(position));
    expect(texts.length).toBeGreaterThan(0);
    expect(recountedTexts).toEqual(texts);
    expect(listDuplicates(texts)).toEqual([]);
  });

  it('stays under half a megabyte', () => {
    const totalBytes = ['tactics.json', 'endgames.json', 'reflex.json']
      .map((name) => statSync(path.join(PUZZLE_FOLDER, name)).size)
      .reduce((sum, size) => sum + size, 0);
    expect(totalBytes).toBeLessThan(MAXIMUM_TOTAL_BYTES);
  });
});
