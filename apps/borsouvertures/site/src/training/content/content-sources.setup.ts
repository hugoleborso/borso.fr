import type { TrainingCard, TrainingSource } from '../training-card.types';
import { buildEndgameLessonCard } from './endgame-lesson-cards.core';
import { buildPatternCards } from './pattern-cards.core';
import { buildStrategyCard } from './strategy-cards.core';
import { buildWordCards } from './word-cards.core';
import type { EndgameEntry, PatternEntry, StrategyEntry, WordEntry } from './written-content.types';

type ContentLoaders<Entry> = Record<string, () => Promise<Entry[]>>;

export class WrittenContentMissingError extends Error {
  constructor(fileName: string) {
    super(`content/training/${fileName} is not in this build`);
    this.name = 'WrittenContentMissingError';
  }
}

const strategyLoaders = import.meta.glob<StrategyEntry[]>(
  '../../../../content/training/strategy.json',
  { import: 'default' },
);
const patternLoaders = import.meta.glob<PatternEntry[]>(
  '../../../../content/training/patterns.json',
  { import: 'default' },
);
const wordLoaders = import.meta.glob<WordEntry[]>('../../../../content/training/words.json', {
  import: 'default',
});
const endgameLoaders = import.meta.glob<EndgameEntry[]>(
  '../../../../content/training/endgames.json',
  { import: 'default' },
);

async function readEntries<Entry>(
  loaders: ContentLoaders<Entry>,
  fileName: string,
): Promise<Entry[]> {
  const [loadEntries] = Object.values(loaders);
  if (loadEntries === undefined) throw new WrittenContentMissingError(fileName);
  return loadEntries();
}

function buildSource(cards: readonly TrainingCard[]): TrainingSource {
  return { listCards: () => cards };
}

async function loadStrategySource(): Promise<TrainingSource> {
  const strategies = await readEntries(strategyLoaders, 'strategy.json');
  return buildSource(strategies.map((entry) => buildStrategyCard(entry)));
}

async function loadPatternsSource(): Promise<TrainingSource> {
  return buildSource(buildPatternCards(await readEntries(patternLoaders, 'patterns.json')));
}

async function loadWordsSource(): Promise<TrainingSource> {
  return buildSource(buildWordCards(await readEntries(wordLoaders, 'words.json')));
}

async function loadEndgameLessonsSource(): Promise<TrainingSource> {
  const lessons = await readEntries(endgameLoaders, 'endgames.json');
  return buildSource(lessons.map((entry) => buildEndgameLessonCard(entry)));
}

const sourceRequests: {
  strategy?: Promise<TrainingSource>;
  patterns?: Promise<TrainingSource>;
  words?: Promise<TrainingSource>;
  endgames?: Promise<TrainingSource>;
} = {};

// @FollowsBlueprint route-suspense-resource
export function readStrategySourceRequest(): Promise<TrainingSource> {
  sourceRequests.strategy ??= loadStrategySource();
  return sourceRequests.strategy;
}

export function readPatternsSourceRequest(): Promise<TrainingSource> {
  sourceRequests.patterns ??= loadPatternsSource();
  return sourceRequests.patterns;
}

export function readWordsSourceRequest(): Promise<TrainingSource> {
  sourceRequests.words ??= loadWordsSource();
  return sourceRequests.words;
}

export function readEndgameLessonsSourceRequest(): Promise<TrainingSource> {
  sourceRequests.endgames ??= loadEndgameLessonsSource();
  return sourceRequests.endgames;
}
