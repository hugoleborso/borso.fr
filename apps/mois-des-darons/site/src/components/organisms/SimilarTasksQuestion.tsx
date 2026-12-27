/** @Feature tasks */

import { useTranslation } from 'react-i18next';
import type { Task } from '../../lib/queries/tasks.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { TaskRow } from '../molecules/TaskRow';

interface SimilarTasksQuestionProps {
  readonly similarTasks: readonly Task[];
  readonly doneTaskIds: ReadonlySet<string>;
  readonly now: Date;
  readonly failure: Error | null;
  readonly isSending: boolean;
  readonly onOpenTask: (taskId: string) => void;
  readonly onGiveUp: () => void;
  readonly onProposeAnyway: () => void;
}

// @FollowsBlueprint organism-presentational
export function SimilarTasksQuestion({
  similarTasks,
  doneTaskIds,
  now,
  failure,
  isSending,
  onOpenTask,
  onGiveUp,
  onProposeAnyway,
}: SimilarTasksQuestionProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-(--form-gap)">
      <p role="status" className="text-[1.0625rem] leading-tight font-bold">
        {t('tasks.proposal.similar')}
      </p>
      <ul className="-mx-5 border-t border-line">
        {similarTasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            isDone={doneTaskIds.has(task.id)}
            now={now}
            titleLines="two"
            onOpen={() => {
              onOpenTask(task.id);
            }}
          />
        ))}
      </ul>
      <FailureNote failure={failure} />
      <Button size="lg" disabled={isSending} onClick={onGiveUp}>
        {t('tasks.proposal.give-up')}
      </Button>
      <Button variant="quiet" disabled={isSending} onClick={onProposeAnyway}>
        {t('tasks.proposal.submit-anyway')}
      </Button>
    </div>
  );
}
