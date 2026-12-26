import { useState } from 'react';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import type { CoachMood } from '@/coach/coach-wording.core';
import { readSessionCelebrations } from '@/coach/session-progress.setup';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import {
  COACH_FIT_CLASS,
  COACH_ROOM_CLASS,
  COACH_STAGE_CLASS,
} from '@/components/atoms/coach-stage-styles';
import { CoachCelebration } from '@/components/molecules/CoachCelebration';

interface CoachSessionCelebrationProps {
  mood: CoachMood;
}

// @FollowsBlueprint organism-machine-bound
export function CoachSessionCelebration({ mood }: CoachSessionCelebrationProps) {
  const characterId = useCoachCharacterId();
  const [celebrations, setCelebrations] = useState(readSessionCelebrations);
  const [celebration, ...next] = celebrations;
  if (celebration === undefined) {
    return (
      <div className={COACH_STAGE_CLASS}>
        <div className={COACH_ROOM_CLASS}>
          <div className={COACH_FIT_CLASS}>
            <CoachAvatar characterId={characterId} mood={mood} />
          </div>
        </div>
      </div>
    );
  }
  return (
    <CoachCelebration
      celebration={celebration}
      characterId={characterId}
      isLast={next.length === 0}
      onNext={() => setCelebrations(next)}
    />
  );
}
