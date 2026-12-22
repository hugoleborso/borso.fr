import { useTranslation } from 'react-i18next';
import { TrainingCounter } from '@/components/atoms/TrainingCounter';
import type { TrainingStepBodyProps } from './training-step-body.types';

// @FollowsBlueprint molecule-presentational
export function TrainingSquaresBody({ step, snapshot }: TrainingStepBodyProps) {
  const { t } = useTranslation();
  if (step.kind !== 'squares') return null;
  const isCounted = step.answerSquares.length > 1;
  if (!isCounted) return null;
  return (
    <TrainingCounter
      value={t('training.squares-found', {
        found: snapshot.foundSquares.length,
        total: step.answerSquares.length,
      })}
    />
  );
}
