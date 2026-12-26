/** @Feature boards */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeleteBoard } from '../../lib/queries/boards.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ConfirmSheet } from '../molecules/ConfirmSheet';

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
  const [isConfirming, setIsConfirming] = useState(false);
  const deletion = useDeleteBoard(boardId);
  return (
    <>
      {canDelete ? (
        <Button
          variant="bare"
          size="icon"
          aria-label={t('boards.delete')}
          title={t('boards.delete')}
          onClick={() => {
            deletion.reset();
            setIsConfirming(true);
          }}
        >
          <Icon name="remove" />
        </Button>
      ) : null}
      {isConfirming ? (
        <ConfirmSheet
          question={t('boards.delete-question')}
          icon="remove"
          action={t('boards.remove')}
          failure={deletion.error}
          isDisabled={deletion.isPending || !canDelete}
          onConfirm={() => {
            onConfirm();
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
