import { readOpeningsRequest } from '@/openings/openingsResource';
import type { TrainingSource } from '@/training/training-card.types';
import { listOpeningCards } from './opening-cards.core';

// @FollowsBlueprint route-suspense-resource
export async function readOpeningsSourceRequest(): Promise<TrainingSource> {
  const { openings } = await readOpeningsRequest();
  const cards = listOpeningCards(openings);
  return { listCards: () => cards };
}
