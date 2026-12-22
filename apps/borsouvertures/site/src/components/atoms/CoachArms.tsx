import type { CoachCharacterId } from '@/coach/coach-character.core';
import { COACH_ARMS } from '@/coach/coach-figure.core';
import type { CoachMood } from '@/coach/coach-wording.core';

interface CoachArmsProps {
  characterId: CoachCharacterId;
  mood: CoachMood;
  color: string;
  strokeWidth: number;
}

// @FollowsBlueprint atom-plain
export function CoachArms({ characterId, mood, color, strokeWidth }: CoachArmsProps) {
  const arms = COACH_ARMS[characterId][mood];
  return (
    <g
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline
        points={arms.left}
        className="origin-[50px_86px] motion-safe:animate-coach-arm-left"
      />
      <polyline
        points={arms.right}
        className="origin-[70px_86px] motion-safe:animate-coach-arm-right"
      />
    </g>
  );
}
