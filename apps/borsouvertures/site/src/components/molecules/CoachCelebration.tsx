import { useTranslation } from 'react-i18next';
import {
  BURST_BY_CELEBRATION,
  type Celebration,
  readCelebrationValues,
  TITLE_KEY_BY_CELEBRATION,
} from '@/coach/celebration.core';
import type { CoachCharacterId } from '@/coach/coach-character.core';
import { CelebrationBurst } from '@/components/atoms/CelebrationBurst';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';

interface CoachCelebrationProps {
  celebration: Celebration;
  characterId: CoachCharacterId;
}

// @FollowsBlueprint molecule-presentational
export function CoachCelebration({ celebration, characterId }: CoachCelebrationProps) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="flex w-full flex-col items-center gap-4 overflow-clip py-16 text-center"
    >
      <div className="relative w-32 sm:w-40">
        <CelebrationBurst kind={BURST_BY_CELEBRATION[celebration.kind]} />
        <CoachAvatar characterId={characterId} mood="proud" />
      </div>
      <p className="text-2xl font-bold text-balance text-ink motion-safe:animate-coach-enter-calm">
        {t(TITLE_KEY_BY_CELEBRATION[celebration.kind], readCelebrationValues(celebration))}
      </p>
    </div>
  );
}
