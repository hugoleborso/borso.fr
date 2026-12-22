import { useAppState } from '@/state/appState';
import { selectCoachCharacterId } from '@/theme/looks.utils';
import type { CoachCharacterId } from './coach-character.core';

// @FollowsBlueprint hook-external-store
export function useCoachCharacterId(): CoachCharacterId {
  const { coachCharacter, lookId } = useAppState();
  return selectCoachCharacterId(coachCharacter, lookId);
}
