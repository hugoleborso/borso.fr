/** @Feature tasks */

import type { CompetitionPhase } from '@domain/competition.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { Task } from '../../lib/queries/tasks.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { EmptyState } from '../molecules/EmptyState';
import { TaskRow } from '../molecules/TaskRow';
import {
  canProposeFrom,
  selectTasksOfView,
  selectTaskViewLabelKeys,
  TASK_BOARD_VIEWS,
  type TaskBoardView,
} from './task-board.core';

interface TaskBoardProps {
  readonly tasks: readonly Task[];
  readonly doneTaskIds: ReadonlySet<string>;
  readonly phase: CompetitionPhase;
  readonly now: Date;
  readonly view: TaskBoardView;
  readonly onViewChange: (view: TaskBoardView) => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onPropose: () => void;
}

// @FollowsBlueprint organism-presentational
export function TaskBoard({
  tasks,
  doneTaskIds,
  phase,
  now,
  view,
  onViewChange,
  onOpenTask,
  onPropose,
}: TaskBoardProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="lg:hidden">
        <SegmentedChoice
          variant="tabs"
          legend={t('tasks.views')}
          options={TASK_BOARD_VIEWS.map((value) => ({
            value,
            label: t(selectTaskViewLabelKeys(value).title),
          }))}
          value={view}
          onChange={onViewChange}
        />
      </div>
      <div className="flex flex-auto flex-col lg:grid lg:grid-cols-3 lg:items-start lg:gap-6">
        {TASK_BOARD_VIEWS.map((column) => {
          const labelKeys = selectTaskViewLabelKeys(column);
          const tasksOfColumn = selectTasksOfView(tasks, column);
          const isEmpty = tasksOfColumn.length === 0;
          const isShownOnPhone = column === view;
          const isMain = column === 'to-do';
          const canPropose = canProposeFrom(column, phase);
          return (
            <section
              key={column}
              aria-label={t(labelKeys.title)}
              className={clsx(
                'min-w-0 flex-auto flex-col lg:flex',
                isShownOnPhone ? 'flex' : 'hidden',
              )}
            >
              <h2
                className={clsx(
                  'hidden h-12 items-center justify-between px-5 text-[1.0625rem] font-bold text-paper lg:flex',
                  isMain ? 'bg-brick' : 'bg-ink',
                )}
              >
                {t(labelKeys.title)}
                <span>{tasksOfColumn.length}</span>
              </h2>
              {isEmpty ? (
                <EmptyState icon="tasks" title={t(labelKeys.empty)}>
                  {canPropose ? (
                    <span className="lg:hidden">
                      <Button variant="strong" onClick={onPropose}>
                        <Icon name="add" strokeWidth={2.5} />
                        {t('tasks.propose')}
                      </Button>
                    </span>
                  ) : null}
                </EmptyState>
              ) : (
                <ul>
                  {tasksOfColumn.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      isDone={doneTaskIds.has(task.id)}
                      now={now}
                      onOpen={() => {
                        onOpenTask(task.id);
                      }}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
