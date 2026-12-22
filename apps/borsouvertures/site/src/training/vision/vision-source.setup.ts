import { readOpeningsRequest } from '@/openings/openingsResource';
import type { TrainingSource } from '@/training/training-card.types';
import { listBlindfoldCards } from './blindfold-cards.core';
import { listKnightRouteCards } from './knight-route-cards.core';
import { listSquareCards } from './square-cards.core';

// @FollowsBlueprint route-suspense-resource
export async function readVisionSourceRequest(): Promise<TrainingSource> {
  const { openings } = await readOpeningsRequest();
  const cards = [...listSquareCards(), ...listKnightRouteCards(), ...listBlindfoldCards(openings)];
  return { listCards: () => cards };
}
