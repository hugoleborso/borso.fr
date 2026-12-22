import { useAppState } from '@/state/appState';
import type { CoachCharacterId } from './coach-character.core';

// @FollowsBlueprint hook-external-store
export function useCoachCharacterId(): CoachCharacterId {
  return useAppState().coachCharacter;
}
