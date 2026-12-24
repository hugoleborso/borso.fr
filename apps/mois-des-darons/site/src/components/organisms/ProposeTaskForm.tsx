/** @Feature tasks */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProposeTask } from '../../lib/queries/tasks.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { TextField } from '../atoms/TextField';
import { TaskLimitChoice } from '../molecules/TaskLimitChoice';
import { EMPTY_TASK_PROPOSAL, readTaskProposal } from './propose-task-form.core';

const DETAIL_ROWS = 3;

interface ProposeTaskFormProps {
  readonly onProposed: () => void;
}

// @FollowsBlueprint organism-form
export function ProposeTaskForm({ onProposed }: ProposeTaskFormProps) {
  const { t } = useTranslation();
  const proposeTask = useProposeTask(onProposed);
  const [isRefused, setIsRefused] = useState(false);
  const form = useForm({
    defaultValues: EMPTY_TASK_PROPOSAL,
    onSubmit: ({ value }) => {
      const proposal = readTaskProposal(value);
      setIsRefused(proposal === null);
      if (proposal !== null) proposeTask.mutate(proposal);
    },
  });
  const values = useSelector(form.store, (state) => state.values);

  return (
    <form
      noValidate
      className="flex flex-col gap-(--form-gap)"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextField
        label={t('tasks.proposal.title')}
        name="title"
        autoComplete="off"
        maxLength={INPUT_BOUNDS.taskTitleLength.maximum}
        value={values.title}
        onValueChange={(title) => {
          setIsRefused(false);
          form.setFieldValue('title', title);
        }}
        error={isRefused ? t('tasks.proposal.title-missing') : undefined}
      />
      <TextField
        label={t('tasks.proposal.detail')}
        name="detail"
        autoComplete="off"
        rows={DETAIL_ROWS}
        maxLength={INPUT_BOUNDS.taskDetailLength.maximum}
        value={values.detail}
        onValueChange={(detail) => {
          form.setFieldValue('detail', detail);
        }}
      />
      <TaskLimitChoice
        limit={values.limit}
        onChange={(limit) => {
          form.setFieldValue('limit', limit);
        }}
      />
      <FailureNote failure={proposeTask.error} />
      <Button type="submit" size="lg" disabled={proposeTask.isPending}>
        {t('tasks.proposal.submit')}
      </Button>
    </form>
  );
}
