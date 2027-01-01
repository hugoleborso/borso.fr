/** @Feature boards */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreateBoard } from '../../lib/queries/boards.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { TextField } from '../atoms/TextField';
import { EMPTY_BOARD_FORM, readNewBoard } from './create-board-form.core';

interface CreateBoardFormProps {
  readonly onCreated: (boardId: string) => void;
}

// @FollowsBlueprint organism-form
export function CreateBoardForm({ onCreated }: CreateBoardFormProps) {
  const { t } = useTranslation();
  const createBoard = useCreateBoard();
  const [isRefused, setIsRefused] = useState(false);
  const form = useForm({
    defaultValues: EMPTY_BOARD_FORM,
    onSubmit: ({ value }) => {
      const board = readNewBoard(value.name);
      setIsRefused(board === null);
      if (board === null) return;
      createBoard.mutate(board, {
        onSuccess: ({ id }) => {
          onCreated(id);
        },
      });
    },
  });
  const name = useSelector(form.store, (state) => state.values.name);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextField
        label={t('boards.name')}
        name="name"
        autoComplete="off"
        maxLength={INPUT_BOUNDS.boardNameLength.maximum}
        value={name}
        onValueChange={(typed) => {
          setIsRefused(false);
          form.setFieldValue('name', typed);
        }}
        error={isRefused ? t('boards.name-missing') : undefined}
      />
      <FailureNote failure={createBoard.error} />
      <Button type="submit" size="lg" disabled={createBoard.isPending}>
        <Icon name="add" strokeWidth={3} />
        {t('boards.create')}
      </Button>
    </form>
  );
}
