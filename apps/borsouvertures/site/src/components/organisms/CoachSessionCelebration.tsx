import { useState } from 'react';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import type { CoachMood } from '@/coach/coach-wording.core';
import { readSessionCelebration } from '@/coach/session-progress.setup';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { CoachCelebration } from '@/components/molecules/CoachCelebration';

interface CoachSessionCelebrationProps {
  mood: CoachMood;
}

// @FollowsBlueprint organism-machine-bound
export function CoachSessionCelebration({ mood }: CoachSessionCelebrationProps) {
  const characterId = useCoachCharacterId();
  const [celebration] = useState(readSessionCelebration);
  if (celebration === null) {
    return (
      <div className="w-36">
        <CoachAvatar characterId={characterId} mood={mood} />
      </div>
    );
  }
  return <CoachCelebration celebration={celebration} characterId={characterId} />;
}
