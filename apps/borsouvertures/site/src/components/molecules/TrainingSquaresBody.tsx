import { useTranslation } from 'react-i18next';
import { TrainingCounter } from '@/components/atoms/TrainingCounter';
import { selectSquareCount } from '@/training/training-snapshot.core';
import type { TrainingStepBodyProps } from './training-step-body.types';

// @FollowsBlueprint molecule-presentational
export function TrainingSquaresBody({ step, snapshot }: TrainingStepBodyProps) {
  const { t } = useTranslation();
  const count = selectSquareCount(step, snapshot);
  if (count === null) return null;
  return <TrainingCounter value={t('training.squares-found', { ...count })} />;
}
