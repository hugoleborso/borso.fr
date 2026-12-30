/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { type ProposalStep, selectProposalOffer } from './board-actions.core';

interface ProposeBoardButtonProps {
  readonly step: ProposalStep;
  readonly isPending: boolean;
  readonly onPropose: () => void;
}

// @FollowsBlueprint organism-presentational
export function ProposeBoardButton({ step, isPending, onPropose }: ProposeBoardButtonProps) {
  const { t } = useTranslation();
  const offer = selectProposalOffer(step, isPending);
  if (offer === 'hidden') return null;
  return (
    <Button size="sm" disabled={offer === 'locked'} onClick={onPropose}>
      {t('boards.propose')}
    </Button>
  );
}
