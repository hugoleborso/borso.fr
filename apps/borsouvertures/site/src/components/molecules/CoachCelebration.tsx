import { useTranslation } from 'react-i18next';
import {
  BURST_BY_CELEBRATION,
  type Celebration,
  TITLE_KEY_BY_CELEBRATION,
} from '@/coach/celebration.core';
import type { CoachCharacterId } from '@/coach/coach-character.core';
import { CelebrationBurst } from '@/components/atoms/CelebrationBurst';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import {
  COACH_FIT_CLASS,
  COACH_ROOM_CLASS,
  COACH_STAGE_CLASS,
} from '@/components/atoms/coach-stage-styles';

interface CoachCelebrationProps {
  celebration: Celebration;
  characterId: CoachCharacterId;
  isLast: boolean;
  onNext: () => void;
}

const STAGE_CLASS =
  'flex w-full min-h-0 flex-col items-center gap-3 tight:gap-1 sideways:gap-1 text-center';
const HINT_CLASS = 'text-sm font-semibold underline underline-offset-4';

// @FollowsBlueprint molecule-presentational
export function CoachCelebration({
  celebration,
  characterId,
  isLast,
  onNext,
}: CoachCelebrationProps) {
  const { t } = useTranslation();
  const scene = (
    <span key={celebration.kind} className={COACH_STAGE_CLASS}>
      <span className={COACH_ROOM_CLASS}>
        <span className={COACH_FIT_CLASS}>
          <CelebrationBurst kind={BURST_BY_CELEBRATION[celebration.kind]} />
          <CoachAvatar characterId={characterId} mood="proud" />
        </span>
      </span>
      <span className="text-lg font-bold leading-tight text-balance motion-safe:animate-coach-enter-calm">
        {t(TITLE_KEY_BY_CELEBRATION[celebration.kind], { ...celebration })}
      </span>
    </span>
  );
  if (isLast) {
    return (
      <div role="status" className={STAGE_CLASS}>
        {scene}
        <span aria-hidden="true" className="flex invisible">
          <span className={HINT_CLASS}>{t('coach.celebration.next')}</span>
        </span>
      </div>
    );
  }
  return (
    <div role="status" className={STAGE_CLASS}>
      <button type="button" className={STAGE_CLASS} onClick={onNext}>
        {scene}
        <span className={HINT_CLASS}>{t('coach.celebration.next')}</span>
      </button>
    </div>
  );
}
