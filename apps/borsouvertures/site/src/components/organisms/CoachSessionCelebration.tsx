import { useState } from 'react';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import { readSessionCelebration } from '@/coach/session-progress.setup';
import { CoachCelebration } from '@/components/molecules/CoachCelebration';

// @FollowsBlueprint organism-machine-bound
export function CoachSessionCelebration() {
  const characterId = useCoachCharacterId();
  const [celebration] = useState(readSessionCelebration);
  if (celebration === null) return null;
  return <CoachCelebration celebration={celebration} characterId={characterId} />;
}
