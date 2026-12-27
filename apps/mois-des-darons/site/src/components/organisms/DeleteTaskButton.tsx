/** @Feature tasks */

import { useTranslation } from 'react-i18next';
import { useDeleteTask } from '../../lib/queries/tasks.queries';
import { DeletionButton } from '../molecules/DeletionButton';

interface DeleteTaskButtonProps {
  readonly taskId: string;
  readonly canDelete: boolean;
  readonly onDeleted: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function DeleteTaskButton({ taskId, canDelete, onDeleted }: DeleteTaskButtonProps) {
  const { t } = useTranslation();
  const deletion = useDeleteTask(taskId);
  return (
    <DeletionButton
      variant="quiet"
      iconClassName="size-5"
      label={t('tasks.delete')}
      question={t('tasks.delete-question')}
      action={t('tasks.remove')}
      canDelete={canDelete}
      deletion={deletion}
      onConfirm={() => {
        deletion.mutate(undefined, { onSuccess: onDeleted });
      }}
    />
  );
}
