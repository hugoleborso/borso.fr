import { useTranslation } from 'react-i18next';
import { TrainingChoiceButton } from '@/components/atoms/TrainingChoiceButton';
import {
  type ChoiceLayout,
  selectChoiceLayout,
  selectChoiceTone,
} from '@/training/training-view.core';
import type { TrainingStepBodyProps } from './training-step-body.types';

const ROWS_CLASS =
  'grid flex-auto auto-rows-[minmax(min-content,1fr)] min-h-0 max-h-80 -mb-1 portrait:short:-mb-2.25 landscape:mb-0';

const CLASS_BY_LAYOUT: Record<ChoiceLayout, string> = {
  grid: ROWS_CLASS + ' gap-2 grid-cols-2 portrait:short:not-first:-mt-1',
  list:
    ROWS_CLASS + ' gap-1.5 grid-cols-1 portrait:short:gap-1.25 portrait:short:not-first:-mt-1.5',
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
