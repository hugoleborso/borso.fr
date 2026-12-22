import { useTranslation } from 'react-i18next';
import { TrainingChoiceButton } from '@/components/atoms/TrainingChoiceButton';
import {
  type ChoiceLayout,
  selectChoiceLayout,
  selectChoiceTone,
} from '@/training/training-view.core';
import type { TrainingStepBodyProps } from './training-step-body.types';

const CLASS_BY_LAYOUT: Record<ChoiceLayout, string> = {
  grid: 'grid grid-cols-2 auto-rows-[minmax(3.5rem,auto)] gap-2.5',
  list: 'grid grid-cols-1 gap-2.5',
};

// @FollowsBlueprint molecule-presentational
export function TrainingChoicesBody({
  step,
  snapshot,
  readText,
  onChooseAnswer,
}: TrainingStepBodyProps) {
  const { t } = useTranslation();
  if (step.kind !== 'choice') return null;
  const choices = step.choices.map((choice) => ({ id: choice.id, label: readText(choice.label) }));
  const layout = selectChoiceLayout(choices.map((choice) => choice.label));
  return (
    <div role="group" aria-label={t('training.choices')} className={CLASS_BY_LAYOUT[layout]}>
      {choices.map((choice) => (
        <TrainingChoiceButton
          key={`${String(snapshot.stepIndex)}-${choice.id}`}
          label={choice.label}
          tone={selectChoiceTone(choice.id, step.answerId, snapshot)}
          onChoose={() => onChooseAnswer(choice.id)}
        />
      ))}
    </div>
  );
}
