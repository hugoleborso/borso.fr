import type { TrainingCard, TrainingSource } from '../training-card.types';
import { buildEndgameLessonCard } from './endgame-lesson-cards.core';
import { buildPatternCards } from './pattern-cards.core';
import { buildStrategyCard } from './strategy-cards.core';
import { buildWordCards } from './word-cards.core';
import type {
  CataloguePlan,
  EndgameEntry,
  PatternEntry,
  StrategyEntry,
  WordEntry,
} from './written-content.types';

type ContentLoaders<Entry> = Record<string, () => Promise<Entry[]>>;

export class WrittenContentMissingError extends Error {
  constructor(fileName: string) {
    super(`content/training/${fileName} is not in this build`);
    this.name = 'WrittenContentMissingError';
  }
}

const planLoaders = import.meta.glob<CataloguePlan[]>('../../../../content/training/plans.json', {
  import: 'default',
});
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

// @FollowsBlueprint route-suspense-resource
export async function readStrategySourceRequest(): Promise<TrainingSource> {
  const [catalogue, strategies] = await Promise.all([
    readEntries(planLoaders, 'plans.json'),
    readEntries(strategyLoaders, 'strategy.json'),
  ]);
  return buildSource(strategies.map((entry) => buildStrategyCard(entry, catalogue)));
}

export async function readPatternsSourceRequest(): Promise<TrainingSource> {
  return buildSource(buildPatternCards(await readEntries(patternLoaders, 'patterns.json')));
}

export async function readWordsSourceRequest(): Promise<TrainingSource> {
  return buildSource(buildWordCards(await readEntries(wordLoaders, 'words.json')));
}

export async function readEndgameLessonsSourceRequest(): Promise<TrainingSource> {
  const lessons = await readEntries(endgameLoaders, 'endgames.json');
  return buildSource(lessons.map((entry) => buildEndgameLessonCard(entry)));
}
