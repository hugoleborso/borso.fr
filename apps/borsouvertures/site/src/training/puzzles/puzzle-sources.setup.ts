import { fetchDecksDocument } from '@/decks/decks-source.adapter';
import { buildReflexCards } from '../reflex/reflex-cards.core';
import { parseReflexPosition } from '../reflex/reflex-position.core';
import type { TrainingCard, TrainingSource } from '../training-card.types';
import { buildPuzzleCard } from './puzzle-cards.core';
import { parsePuzzle, type Puzzle, selectPuzzleFileLoad } from './puzzle-document.core';

const PUZZLE_FILE_URLS = {
  tactics: '/training/puzzles/tactics.json',
  endgames: '/training/puzzles/endgames.json',
  reflex: '/training/puzzles/reflex.json',
} as const;

async function loadPuzzleTexts(url: string): Promise<string[]> {
  const load = selectPuzzleFileLoad(url, await fetchDecksDocument(url));
  if (load.failure === null) return load.texts;
  throw load.failure;
}

async function loadPuzzles(url: string): Promise<Puzzle[]> {
  return (await loadPuzzleTexts(url)).map((text) => parsePuzzle(text));
}

function buildSource(cards: readonly TrainingCard[]): TrainingSource {
  return { listCards: () => cards };
}

// @FollowsBlueprint route-suspense-resource
export async function readTacticsSourceRequest(): Promise<TrainingSource> {
  const puzzles = await loadPuzzles(PUZZLE_FILE_URLS.tactics);
  return buildSource(puzzles.map((puzzle) => buildPuzzleCard('tactics', puzzle)));
}

export async function readEndgameProblemsSourceRequest(): Promise<TrainingSource> {
  const puzzles = await loadPuzzles(PUZZLE_FILE_URLS.endgames);
  return buildSource(puzzles.map((puzzle) => buildPuzzleCard('endgames', puzzle)));
}

export async function readReflexSourceRequest(): Promise<TrainingSource> {
  const [puzzles, positionTexts] = await Promise.all([
    loadPuzzles(PUZZLE_FILE_URLS.tactics),
    loadPuzzleTexts(PUZZLE_FILE_URLS.reflex),
  ]);
  const positions = positionTexts.map((text) => parseReflexPosition(text));
  return buildSource(buildReflexCards(puzzles, positions));
}
