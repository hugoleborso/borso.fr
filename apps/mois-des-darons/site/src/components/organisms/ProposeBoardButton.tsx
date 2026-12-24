/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import type { ProposalStep } from './board-actions.core';

interface ProposeBoardButtonProps {
  readonly step: ProposalStep;
  readonly isPending: boolean;
  readonly onPropose: () => void;
}

// @FollowsBlueprint organism-presentational
export function ProposeBoardButton({ step, isPending, onPropose }: ProposeBoardButtonProps) {
  const { t } = useTranslation();
  if (step === 'nothing-new') return null;
  return (
    <Button size="sm" disabled={step === 'incomplete' || isPending} onClick={onPropose}>
      {t('boards.propose')}
    </Button>
  );
}
