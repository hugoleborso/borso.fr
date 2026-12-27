/** @Feature boards */

import { useTranslation } from 'react-i18next';
import { useDeleteBoard } from '../../lib/queries/boards.queries';
import { DeletionButton } from '../molecules/DeletionButton';

interface DeleteBoardButtonProps {
  readonly boardId: string;
  readonly canDelete: boolean;
  readonly onConfirm: () => void;
  readonly onDeleted: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function DeleteBoardButton({
  boardId,
  canDelete,
  onConfirm,
  onDeleted,
}: DeleteBoardButtonProps) {
  const { t } = useTranslation();
  const deletion = useDeleteBoard(boardId);
  return (
    <DeletionButton
      variant="bare"
      label={t('boards.delete')}
      question={t('boards.delete-question')}
      action={t('boards.remove')}
      canDelete={canDelete}
      deletion={deletion}
      onConfirm={() => {
        onConfirm();
        deletion.mutate(undefined, { onSuccess: onDeleted });
      }}
    />
  );
}
