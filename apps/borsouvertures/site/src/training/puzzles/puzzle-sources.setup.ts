import { fetchDecksDocument } from '@/decks/decks-source.adapter';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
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

interface PuzzleRequests {
  tacticPuzzles?: Promise<Puzzle[]>;
  tactics?: Promise<TrainingSource>;
  endgames?: Promise<TrainingSource>;
  reflex?: Promise<TrainingSource>;
}

const requests: PuzzleRequests = {};

async function loadPuzzleTexts(url: string): Promise<string[]> {
  const load = selectPuzzleFileLoad(url, await fetchDecksDocument(url));
  if (load.failure === null) return load.texts;
  const { failure, isFailureReported } = load;
  if (isFailureReported) reportTaggedError(failure, failure.tags);
  throw failure;
}

async function loadPuzzles(url: string): Promise<Puzzle[]> {
  return (await loadPuzzleTexts(url)).map((text) => parsePuzzle(text));
}

function readTacticPuzzlesRequest(): Promise<Puzzle[]> {
  requests.tacticPuzzles ??= loadPuzzles(PUZZLE_FILE_URLS.tactics);
  return requests.tacticPuzzles;
}

function buildSource(cards: readonly TrainingCard[]): TrainingSource {
  return { listCards: () => cards };
}

async function loadTacticsSource(): Promise<TrainingSource> {
  const puzzles = await readTacticPuzzlesRequest();
  return buildSource(puzzles.map((puzzle) => buildPuzzleCard('tactics', puzzle)));
}

async function loadEndgameProblemsSource(): Promise<TrainingSource> {
  const puzzles = await loadPuzzles(PUZZLE_FILE_URLS.endgames);
  return buildSource(puzzles.map((puzzle) => buildPuzzleCard('endgames', puzzle)));
}

async function loadReflexSource(): Promise<TrainingSource> {
  const [puzzles, positionTexts] = await Promise.all([
    readTacticPuzzlesRequest(),
    loadPuzzleTexts(PUZZLE_FILE_URLS.reflex),
  ]);
  const positions = positionTexts.map((text) => parseReflexPosition(text));
  return buildSource(buildReflexCards(puzzles, positions));
}

// @FollowsBlueprint route-suspense-resource
export function readTacticsSourceRequest(): Promise<TrainingSource> {
  requests.tactics ??= loadTacticsSource();
  return requests.tactics;
}

export function readEndgameProblemsSourceRequest(): Promise<TrainingSource> {
  requests.endgames ??= loadEndgameProblemsSource();
  return requests.endgames;
}

export function readReflexSourceRequest(): Promise<TrainingSource> {
  requests.reflex ??= loadReflexSource();
  return requests.reflex;
}
