import { useTranslation } from 'react-i18next';
import type { Mission } from '@/coach/mission.core';
import { DISPLAY_CLASS } from '@/components/atoms/display-styles';
import { Icon } from '@/components/atoms/Icon';
import type { ValueByFlag } from '@/lib/componentTable.types';
import type { Skill } from '@/training/training-card.types';
import { selectMissionTone, type MissionTone } from './mission-tone.core';
import { selectSkillFace } from './training-skill-face.core';

interface MissionRowProps {
  mission: Mission;
  order: number;
  onOpen: (skill: Skill) => void;
}

const ROW_CLASS =
  'flex items-center gap-3 w-full min-h-13.5 short:min-h-11.5 tight:min-h-11 sideways:min-h-11 text-left font-bold text-lg sideways:text-base leading-tight touch-manipulation ' +
  'transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]';

const ROW_CLASS_BY_DONE: ValueByFlag<string> = {
  true: ROW_CLASS + ' text-on-mission-done',
  false: ROW_CLASS,
};

const MEDAL_CLASS =
  'inline-flex items-center justify-center size-10 short:size-9 tight:size-8 shrink-0 rounded-medal shadow-medal';

const PROGRESS_CLASS = DISPLAY_CLASS + ' text-xl tabular-nums';

const ROWS_START_ORDER = 2;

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

const MEDAL_CLASS_BY_TONE: Record<MissionTone, string> = {
  first: MEDAL_CLASS + ' bg-mission-first-medal text-on-mission-first-medal',
  second: MEDAL_CLASS + ' bg-mission-second-medal text-on-mission-second-medal',
  third: MEDAL_CLASS + ' bg-mission-third-medal text-on-mission-third-medal',
  done: MEDAL_CLASS + ' bg-mission-done-medal text-on-mission-done-medal',
};

// @FollowsBlueprint molecule-presentational
export function MissionRow({ mission, order, onOpen }: MissionRowProps) {
  const { t } = useTranslation();
  const { skill, doneCount, targetCount, isDone } = mission;
  const icon = isDone ? 'done' : selectSkillFace(skill).icon;
  return (
    <li
      className="border-b-(length:--border-mission-rule) border-dotted border-sheet-rule last:border-b-0 animate-arrive"
      style={{
        animationDelay: `calc(var(--motion-stagger) * ${String(order + ROWS_START_ORDER)})`,
      }}
    >
      <button
        type="button"
        className={ROW_CLASS_BY_DONE[`${isDone}`]}
        onClick={() => onOpen(skill)}
      >
        <span className={MEDAL_CLASS_BY_TONE[selectMissionTone(order, isDone)]}>
          <Icon name={icon} />
        </span>
        <span className="flex-1 min-w-0">{t(LABEL_KEY_BY_SKILL[skill])}</span>
        <span className={PROGRESS_CLASS}>
          {t('coach.home.mission-count', { done: doneCount, total: targetCount })}
        </span>
      </button>
    </li>
  );
}
