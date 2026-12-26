/** @Feature tasks */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeleteTask } from '../../lib/queries/tasks.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ConfirmSheet } from '../molecules/ConfirmSheet';

interface DeleteTaskButtonProps {
  readonly taskId: string;
  readonly canDelete: boolean;
  readonly onDeleted: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function DeleteTaskButton({ taskId, canDelete, onDeleted }: DeleteTaskButtonProps) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const deletion = useDeleteTask(taskId);
  return (
    <>
      {canDelete ? (
        <Button
          variant="quiet"
          size="icon"
          aria-label={t('tasks.delete')}
          title={t('tasks.delete')}
          onClick={() => {
            deletion.reset();
            setIsConfirming(true);
          }}
        >
          <Icon name="remove" className="size-5" />
        </Button>
      ) : null}
      {isConfirming ? (
        <ConfirmSheet
          question={t('tasks.delete-question')}
          icon="remove"
          action={t('tasks.remove')}
          failure={deletion.error}
          isDisabled={deletion.isPending || !canDelete}
          onConfirm={() => {
            deletion.mutate(undefined, { onSuccess: onDeleted });
          }}
          onClose={() => {
            setIsConfirming(false);
          }}
        />
      ) : null}
    </>
  );
}
