import type { Skill } from '@/training/training-card.types';
import { readTrainingSourceLoad } from '@/training/training-sources.setup';
import {
  type CardRatings,
  type CardRatingsBySkill,
  listSkillsToLoad,
  mergeCardRatings,
} from './card-ratings.core';

const store: { ratingsBySkill: CardRatingsBySkill; ratingByCardId: CardRatings } = {
  ratingsBySkill: new Map(),
  ratingByCardId: new Map(),
};
const listeners = new Set<() => void>();
const pendingRequestBySkills = new Map<string, Promise<void>>();

async function loadSkillRatings(skill: Skill): Promise<void> {
  const { source } = await readTrainingSourceLoad(skill);
  if (source === null) return;
  const ratings = new Map(source.listCards().map((card) => [card.cardId, card.rating]));
  store.ratingsBySkill = new Map([...store.ratingsBySkill, [skill, ratings]]);
  store.ratingByCardId = mergeCardRatings(store.ratingsBySkill);
  for (const listener of listeners) listener();
}

export async function loadMissingCardRatings(skills: readonly Skill[]): Promise<void> {
  const skillsToLoad = listSkillsToLoad(skills, store.ratingsBySkill);
  await Promise.all(skillsToLoad.map((skill) => loadSkillRatings(skill)));
}

// @FollowsBlueprint route-suspense-resource
export function readCardRatingsRequest(skills: readonly Skill[]): Promise<void> {
  const key = skills.join(' ');
  const request = pendingRequestBySkills.get(key) ?? loadMissingCardRatings(skills);
  pendingRequestBySkills.set(key, request);
  return request;
}

export function readCardRatings(): CardRatings {
  return store.ratingByCardId;
}

export function subscribeToCardRatings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
