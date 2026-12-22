import { useTranslation } from 'react-i18next';
import type { Mission } from '@/coach/mission.core';
import { Icon } from '@/components/atoms/Icon';
import type { ValueByFlag } from '@/lib/componentTable.types';
import type { Skill } from '@/training/training-card.types';
import { selectSkillFace } from './training-skill-face.core';

interface MissionRowProps {
  mission: Mission;
  onOpen: (skill: Skill) => void;
}

const LABEL_KEY_BY_SKILL = {
  blunders: 'coach.mission.blunders',
  tactics: 'coach.mission.tactics',
  endgames: 'coach.mission.endgames',
  openings: 'coach.mission.openings',
  patterns: 'coach.mission.patterns',
  strategy: 'coach.mission.strategy',
  words: 'coach.mission.words',
  vision: 'coach.mission.vision',
  reflex: 'coach.mission.reflex',
} as const satisfies Record<Skill, string>;

const LABEL_CLASS_BY_DONE: ValueByFlag<string> = {
  true: 'flex-1 min-w-0 leading-tight opacity-70',
  false: 'flex-1 min-w-0 leading-tight',
};

const DONE_FIELD_CLASS = 'block bg-verdict-right text-on-verdict-right';

// @FollowsBlueprint molecule-presentational
export function MissionRow({ mission, onOpen }: MissionRowProps) {
  const { t } = useTranslation();
  const { skill, doneCount, targetCount, isDone } = mission;
  const face = selectSkillFace(skill);
  const look = isDone
    ? { icon: 'check' as const, fieldClass: DONE_FIELD_CLASS }
    : { icon: face.icon, fieldClass: face.fieldClass };
  return (
    <button
      type="button"
      className="flex items-center gap-3 w-full min-h-14 text-left font-bold transition-transform duration-(--motion-press) ease-spring active:scale-(--press-scale)"
      onClick={() => onOpen(skill)}
    >
      <span className="overflow-hidden rounded-control">
        <span className={look.fieldClass}>
          <span className="flex items-center justify-center size-10">
            <Icon name={look.icon} />
          </span>
        </span>
      </span>
      <span className={LABEL_CLASS_BY_DONE[`${isDone}`]}>{t(LABEL_KEY_BY_SKILL[skill])}</span>
      <span className="font-heading font-heavy tabular-nums">
        {t('coach.home.mission-count', { done: doneCount, total: targetCount })}
      </span>
    </button>
  );
}
