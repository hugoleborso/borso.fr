import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { COACH_CHARACTERS, type CoachCharacterId } from '@/coach/coach-character.core';
import type { CoachMood } from '@/coach/coach-wording.core';
import { CoachCrown } from '@/components/atoms/CoachCrown';
import { CoachFighter } from '@/components/atoms/CoachFighter';
import { CoachFlame } from '@/components/atoms/CoachFlame';
import { CoachGrenadine } from '@/components/atoms/CoachGrenadine';
import type { CoachStickHold } from '@/coach/coach-figure.core';

interface CoachFigureProps {
  mood: CoachMood;
  goalPercent: number;
  stickPose: CoachStickHold;
}

const FULL_PERCENT = 100;

const FIGURE_BY_CHARACTER = {
  fighter: CoachFighter,
  crown: CoachCrown,
  flame: CoachFlame,
  grenadine: CoachGrenadine,
} as const satisfies Record<CoachCharacterId, ComponentType<CoachFigureProps>>;

const ENTRANCE_BASE = 'block size-full origin-bottom motion-reduce:animate-coach-fade-in';

const ENTRANCE_CLASS_BY_MOOD = {
  calm: `${ENTRANCE_BASE} motion-safe:animate-coach-enter-calm`,
  happy: `${ENTRANCE_BASE} motion-safe:animate-coach-enter-happy`,
  'fired-up': `${ENTRANCE_BASE} motion-safe:animate-coach-enter-fired-up`,
  worried: `${ENTRANCE_BASE} motion-safe:animate-coach-enter-worried`,
  proud: `${ENTRANCE_BASE} motion-safe:animate-coach-enter-proud`,
  sleepy: `${ENTRANCE_BASE} motion-safe:animate-coach-enter-sleepy`,
} as const satisfies Record<CoachMood, string>;

const FIGURE_BASE = 'block size-full origin-bottom overflow-visible';

const FIGURE_CLASS_BY_MOOD = {
  calm: `${FIGURE_BASE} motion-safe:animate-coach-idle-calm`,
  happy: `${FIGURE_BASE} motion-safe:animate-coach-idle-happy`,
  'fired-up': `${FIGURE_BASE} motion-safe:animate-coach-idle-fired-up`,
  worried: `${FIGURE_BASE} motion-safe:animate-coach-idle-worried`,
  proud: `${FIGURE_BASE} motion-safe:animate-coach-idle-proud`,
  sleepy: `${FIGURE_BASE} motion-safe:animate-coach-idle-sleepy`,
} as const satisfies Record<CoachMood, string>;

const MOOD_KEY = {
  calm: 'coach.mood.calm',
  happy: 'coach.mood.happy',
  'fired-up': 'coach.mood.fired-up',
  worried: 'coach.mood.worried',
  proud: 'coach.mood.proud',
  sleepy: 'coach.mood.sleepy',
} as const satisfies Record<CoachMood, string>;

interface CoachAvatarProps {
  characterId: CoachCharacterId;
  mood: CoachMood;
  goalPercent?: number;
  stickPose?: CoachStickHold;
}

// @FollowsBlueprint atom-lookup-variants
export function CoachAvatar({
  characterId,
  mood,
  goalPercent = FULL_PERCENT,
  stickPose = 'leaning',
}: CoachAvatarProps) {
  const { t } = useTranslation();
  const Figure = FIGURE_BY_CHARACTER[characterId];
  return (
    <span
      role="img"
      aria-label={t('coach.avatar', {
        name: COACH_CHARACTERS[characterId].name,
        mood: t(MOOD_KEY[mood]),
      })}
      className="relative block aspect-[148/172] w-full"
    >
      <span key={`${characterId} ${mood}`} className={ENTRANCE_CLASS_BY_MOOD[mood]}>
        <svg viewBox="-14 -22 148 172" aria-hidden="true" className={FIGURE_CLASS_BY_MOOD[mood]}>
          <Figure mood={mood} goalPercent={goalPercent} stickPose={stickPose} />
        </svg>
      </span>
    </span>
  );
}
