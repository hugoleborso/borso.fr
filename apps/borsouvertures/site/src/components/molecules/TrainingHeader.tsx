import { useTranslation } from 'react-i18next';
import { ComboBadge } from '@/components/atoms/ComboBadge';
import { CountUp } from '@/components/atoms/CountUp';
import { Icon } from '@/components/atoms/Icon';
import { TrainingProgress } from '@/components/atoms/TrainingProgress';
import type { TrainingSnapshot } from '@/training/training-machine.types';
import {
  listProgressMarks,
  hasReachedComboTier,
  selectComboTier,
  selectSessionPosition,
} from '@/training/training-view.core';
import { IconButton } from './IconButton';
import type { SkillFace } from './training-skill-face.core';

interface TrainingHeaderProps {
  face: SkillFace;
  snapshot: TrainingSnapshot;
  onLeave: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TrainingHeader({ face, snapshot, onLeave }: TrainingHeaderProps) {
  const { t } = useTranslation();
  const position = selectSessionPosition(snapshot);
  const total = snapshot.cardCount;
  const skill = t(face.nameKey);
  return (
    <header className="flex items-center gap-2 h-13 -mx-3">
      <h2 className="sr-only">{t('training.progress', { skill, position, total })}</h2>
      <IconButton label={t('training.leave')} icon="close" onActivate={onLeave} />
      <TrainingProgress marks={listProgressMarks(snapshot)} />
      {snapshot.isReturn ? (
        <span className="shrink-0 text-sm font-bold">{t('training.return')}</span>
      ) : null}
      <ComboBadge
        combo={snapshot.combo}
        tier={selectComboTier(snapshot.combo)}
        isTierNew={hasReachedComboTier(snapshot.combo)}
        label={t('training.combo', { combo: snapshot.combo })}
      />
      <span className="flex items-center gap-1 pr-3 text-base font-heading font-heavy tabular-nums">
        <span data-motion-target="daily-points" className="inline-flex">
          <Icon name="flame" />
        </span>
        <span className="sr-only">{t('training.points-today')}</span>
        <CountUp value={snapshot.dailyGoal.points} format={String} />
      </span>
    </header>
  );
}
