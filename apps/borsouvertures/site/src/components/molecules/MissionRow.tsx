import { useTranslation } from 'react-i18next';
import type { Mission } from '@/coach/mission.core';
import { DISPLAY_CLASS } from '@/components/atoms/display-styles';
import { Icon, type IconName } from '@/components/atoms/Icon';
import type { Skill } from '@/training/training-card.types';
import { selectMissionTone, type MissionTone } from './mission-tone.core';
import { selectSkillFace } from './training-skill-face.core';

interface MissionRowProps {
  mission: Mission;
  order: number;
  onOpen: (skill: Skill) => void;
}

interface MissionLook {
  icon: IconName | null;
  row: string;
  medal: string;
}

const ROW_CLASS =
  'flex items-center gap-3 w-full min-h-13.5 px-(--pad-mission) rounded-mission text-left font-bold text-lg leading-tight ' +
  'border-(length:--border-card) border-outline touch-manipulation ' +
  'transition-transform duration-(--motion-press) ease-press active:[transform:var(--transform-tap)]';

const MEDAL_CLASS =
  'inline-flex items-center justify-center size-10 shrink-0 rounded-medal border-(length:--border-meter) border-outline shadow-medal';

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

const LOOK_BY_TONE: Record<MissionTone, MissionLook> = {
  first: {
    icon: null,
    row:
      ROW_CLASS +
      ' rotate-(--tilt-first) bg-mission-first text-on-mission-first shadow-mission-first',
    medal: MEDAL_CLASS + ' bg-mission-first-medal text-on-mission-first-medal',
  },
  second: {
    icon: null,
    row:
      ROW_CLASS +
      ' rotate-(--tilt-second) bg-mission-second text-on-mission-second shadow-mission-second',
    medal: MEDAL_CLASS + ' bg-mission-second-medal text-on-mission-second-medal',
  },
  third: {
    icon: null,
    row:
      ROW_CLASS +
      ' rotate-(--tilt-third) bg-mission-third text-on-mission-third shadow-mission-third',
    medal: MEDAL_CLASS + ' bg-mission-third-medal text-on-mission-third-medal',
  },
  done: {
    icon: 'done',
    row:
      ROW_CLASS + ' rotate-(--tilt-third) bg-mission-done text-on-mission-done shadow-mission-done',
    medal: MEDAL_CLASS + ' bg-mission-done-medal text-on-mission-done-medal',
  },
};

// @FollowsBlueprint molecule-presentational
export function MissionRow({ mission, order, onOpen }: MissionRowProps) {
  const { t } = useTranslation();
  const { skill, doneCount, targetCount, isDone } = mission;
  const look = LOOK_BY_TONE[selectMissionTone(order, isDone)];
  return (
    <li
      className="border-b-(length:--border-mission-rule) border-dotted border-sheet-rule last:border-b-0 animate-arrive"
      style={{
        animationDelay: `calc(var(--motion-stagger) * ${String(order + ROWS_START_ORDER)})`,
      }}
    >
      <button type="button" className={look.row} onClick={() => onOpen(skill)}>
        <span className={look.medal}>
          <Icon name={look.icon ?? selectSkillFace(skill).icon} />
        </span>
        <span className="flex-1 min-w-0">{t(LABEL_KEY_BY_SKILL[skill])}</span>
        <span className={PROGRESS_CLASS}>
          {t('coach.home.mission-count', { done: doneCount, total: targetCount })}
        </span>
      </button>
    </li>
  );
}
