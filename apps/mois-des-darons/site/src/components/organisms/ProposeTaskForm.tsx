/** @Feature tasks */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProposeTask, useSendOf, type Task } from '../../lib/queries/tasks.queries';
import { selectSimilarTasks } from '../../lib/similar-tasks.core';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { TextField } from '../atoms/TextField';
import { TaskLimitChoice } from '../molecules/TaskLimitChoice';
import {
  EMPTY_TASK_PROPOSAL,
  isProposalTyped,
  readTaskProposal,
  type TaskProposalValues,
} from './propose-task-form.core';
import { SimilarTasksQuestion } from './SimilarTasksQuestion';

const DETAIL_ROWS = 3;

interface ProposeTaskFormProps {
  readonly tasks: readonly Task[];
  readonly doneTaskIds: ReadonlySet<string>;
  readonly now: Date;
  readonly onOpenTask: (taskId: string) => void;
  readonly onGiveUp: () => void;
  readonly onProposed: () => void;
}

interface ProposalDoubt {
  readonly proposal: TaskProposalValues;
  readonly similarTaskIds: readonly string[];
}

// @FollowsBlueprint organism-form
export function ProposeTaskForm({
  tasks,
  doneTaskIds,
  now,
  onOpenTask,
  onGiveUp,
  onProposed,
}: ProposeTaskFormProps) {
  const { t } = useTranslation();
  const proposeTask = useProposeTask();
  const [isRefused, setIsRefused] = useState(false);
  const [doubt, setDoubt] = useState<ProposalDoubt | null>(null);
  const doubtedSend = useSendOf(doubt?.proposal ?? null);
  const sendProposal = (proposal: TaskProposalValues) => {
    proposeTask.mutate(proposal, { onSuccess: onProposed });
  };
  const form = useForm({
    defaultValues: EMPTY_TASK_PROPOSAL,
    onSubmit: ({ value }) => {
      const proposal = readTaskProposal(value);
      setIsRefused(proposal === null);
      if (proposal === null) return;
      const similarTasks = selectSimilarTasks(tasks, proposal.title);
      if (similarTasks.length === 0) {
        sendProposal(proposal);
        return;
      }
      setDoubt({ proposal, similarTaskIds: similarTasks.map(({ id }) => id) });
    },
  });
  const values = useSelector(form.store, (state) => state.values);

  const similarTasks = (doubt?.similarTaskIds ?? []).flatMap(
    (taskId) => tasks.find(({ id }) => id === taskId) ?? [],
  );

  if (doubt !== null && similarTasks.length > 0) {
    return (
      <SimilarTasksQuestion
        similarTasks={similarTasks}
        doneTaskIds={doneTaskIds}
        now={now}
        failure={doubtedSend.failure}
        isSending={doubtedSend.isSending}
        onOpenTask={onOpenTask}
        onGiveUp={onGiveUp}
        onProposeAnyway={() => {
          sendProposal(doubt.proposal);
        }}
      />
    );
  }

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
      <FailureNote
        failure={isProposalTyped(proposeTask.variables, values) ? proposeTask.error : null}
      />
      <Button type="submit" size="lg" disabled={proposeTask.isPending}>
        {t('tasks.proposal.submit')}
      </Button>
    </form>
  );
}
