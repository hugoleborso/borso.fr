import { useTranslation } from 'react-i18next';
import { ComboBadge } from '@/components/atoms/ComboBadge';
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
    <header className="flex items-center gap-2.5 w-full pl-1 pr-4 landscape:px-0">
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
        word={t('looks.combo')}
        label={t('training.combo', { combo: snapshot.combo })}
      />
    </header>
  );
}
