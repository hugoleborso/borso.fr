/** @Feature boards */

import { useForm } from '@borso/shared/form/form';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { type ProposalStep, selectProposalRefusal } from './board-actions.core';

interface ProposeBoardButtonProps {
  readonly step: ProposalStep;
  readonly isPending: boolean;
  readonly onPropose: () => void;
}

// @FollowsBlueprint organism-presentational
export function ProposeBoardButton({ step, isPending, onPropose }: ProposeBoardButtonProps) {
  const { t } = useTranslation();
  const refusal = selectProposalRefusal(step);
  const form = useForm({
    validators: { onSubmit: () => (refusal === null ? undefined : t(refusal)) },
    onSubmit: onPropose,
  });
  if (step === 'nothing-new') return null;
  return (
    <Button size="sm" disabled={isPending} onClick={() => void form.handleSubmit()}>
      {t('boards.propose')}
    </Button>
  );
}
