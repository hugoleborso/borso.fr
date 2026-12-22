import { type CoachCharacterId, DEFAULT_COACH_CHARACTER_ID } from './coach-character.core';

// @FollowsBlueprint hook-external-store
export function useCoachCharacterId(): CoachCharacterId {
  return DEFAULT_COACH_CHARACTER_ID;
}
