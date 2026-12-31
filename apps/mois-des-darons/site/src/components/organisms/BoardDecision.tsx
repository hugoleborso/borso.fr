/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { type Board, useDecideVersion } from '../../lib/queries/boards.queries';
import { ActionBar } from '../atoms/ActionBar';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

interface BoardDecisionProps {
  readonly boardId: string;
  readonly versionId: string;
  readonly onFailure: (failure: unknown) => void;
  readonly onDecided: (board: Board | null) => void;
}

// @FollowsBlueprint organism-mutation-panel
export function BoardDecision({ boardId, versionId, onFailure, onDecided }: BoardDecisionProps) {
  const { t } = useTranslation();
  const decision = useDecideVersion(boardId, onFailure);
  const decide = (isAccepted: boolean) => {
    onFailure(null);
    decision.mutate({ versionId, isAccepted }, { onSuccess: onDecided });
  };
  return (
    <ActionBar>
      <Button
        variant="quiet"
        disabled={decision.isPendingFor({ versionId })}
        onClick={() => {
          decide(false);
        }}
      >
        <Icon name="close" strokeWidth={2.5} />
        {t('boards.refuse')}
      </Button>
      <Button
        disabled={decision.isPendingFor({ versionId })}
        onClick={() => {
          decide(true);
        }}
      >
        <Icon name="done" strokeWidth={3} />
        {t('boards.accept')}
      </Button>
    </ActionBar>
  );
}
