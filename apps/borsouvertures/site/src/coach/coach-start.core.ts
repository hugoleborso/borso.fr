import type { AppScreen } from '@/navigation/app-screen.core';
import type { Skill } from '@/training/training-card.types';
import type { CoachAction } from './coach-advice.core';
import { findNextMission, type Mission } from './mission.core';

export function buildSkillScreen(skill: Skill): AppScreen {
  return { kind: 'training-session', skill, gameId: null };
}

// @FollowsBlueprint core-decision
export function selectStartScreen(action: CoachAction, missions: readonly Mission[]): AppScreen {
  if (action.kind === 'skill') return buildSkillScreen(action.skill);
  if (action.kind === 'games') return { kind: 'games' };
  const nextMission = findNextMission(missions);
  return nextMission === null ? { kind: 'train' } : buildSkillScreen(nextMission.skill);
}
