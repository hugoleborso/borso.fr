import { readGameAnalyses, readGameAnalysesRequest } from '@/games/game-analyses.store';
import { readPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { createSnapshotReader } from '@/games/snapshot-reader.utils';
import type { Skill } from '@/training/training-card.types';
import { readTrainingSourceLoad } from '@/training/training-sources.setup';
import {
  type CardRatings,
  type CardRatingsBySkill,
  mergeCardRatings,
  rateGameBlunders,
} from './card-ratings.core';

const SKILLS_RATED_BY_THE_GAMES: ReadonlySet<Skill> = new Set(['blunders']);

const store: { ratingsBySkill: CardRatingsBySkill } = { ratingsBySkill: new Map() };
const listeners = new Set<() => void>();
const pendingRequestBySkills = new Map<string, Promise<void>>();

const readBlunderRatings = createSnapshotReader(rateGameBlunders);
const readMergedRatings = createSnapshotReader(mergeCardRatings);

async function loadSkillRatings(skill: Skill): Promise<void> {
  if (SKILLS_RATED_BY_THE_GAMES.has(skill) || store.ratingsBySkill.has(skill)) return;
  const { source } = await readTrainingSourceLoad(skill);
  if (source === null) return;
  const ratings = new Map(source.listCards().map((card) => [card.cardId, card.rating]));
  store.ratingsBySkill = new Map([...store.ratingsBySkill, [skill, ratings]]);
  for (const listener of listeners) listener();
}

export async function loadMissingCardRatings(skills: readonly Skill[]): Promise<void> {
  await Promise.all([
    readPlayedGamesRequest(),
    readGameAnalysesRequest(),
    ...skills.map((skill) => loadSkillRatings(skill)),
  ]);
}

// @FollowsBlueprint route-suspense-resource
export function readCardRatingsRequest(skills: readonly Skill[]): Promise<void> {
  const key = skills.join(' ');
  const request = pendingRequestBySkills.get(key) ?? loadMissingCardRatings(skills);
  pendingRequestBySkills.set(key, request);
  return request;
}

export function readCardRatings(): CardRatings {
  return readMergedRatings(
    store.ratingsBySkill,
    readBlunderRatings(readPlayedGames(), readGameAnalyses()),
  );
}

export function subscribeToCardRatings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
