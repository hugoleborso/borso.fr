import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { Icon } from '../components/atoms/Icon';
import { PageBody } from '../components/atoms/PageBody';
import { PageHeader } from '../components/molecules/PageHeader';
import { Sheet } from '../components/molecules/Sheet';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { ProposeTaskForm } from '../components/organisms/ProposeTaskForm';
import {
  composeTaskBoardViewName,
  selectDoneTaskIds,
  parseTaskBoardView,
  type TaskBoardView,
} from '../components/organisms/task-board.core';
import { TaskBoard } from '../components/organisms/TaskBoard';
import { TaskDetailSheet } from '../components/organisms/TaskDetailSheet';
import { useCompetitionNow } from '../lib/countdown.hook';
import { openScreen } from '../lib/navigation.core';
import {
  closeInPlace,
  navigateTo,
  openInPlace,
  replaceWith,
  usePlace,
} from '../lib/navigation.store';
import { isReadMissing } from '../lib/queries/failed-reads.core';
import { useSuccesses } from '../lib/queries/successes.queries';
import { useTasks } from '../lib/queries/tasks.queries';
import type { ScreenPageProps } from './screen-page.types';

function showView(view: TaskBoardView): void {
  replaceWith({ ...openScreen('tasks'), view: composeTaskBoardViewName(view) });
}

// @FollowsBlueprint route-list-page
export function TasksPage({ member, competition }: ScreenPageProps) {
  const { t } = useTranslation();
  const place = usePlace();
  const now = useCompetitionNow(competition.now);
  const tasks = useTasks(now);
  const successes = useSuccesses();
  const [isProposing, setIsProposing] = useState(false);
  const { phase } = competition;
  const isOver = phase === 'over';
  const view = parseTaskBoardView(place.view);

  const knownTasks = tasks.data?.tasks ?? [];
  const doneTaskIds = selectDoneTaskIds(knownTasks, successes.data?.successes ?? [], {
    memberId: member.id,
    phase,
    now,
  });

  const startProposing = () => {
    setIsProposing(true);
  };
  const stopProposing = () => {
    setIsProposing(false);
  };
  const openTask = (taskId: string) => {
    openInPlace({ ...place, taskId });
  };

  const renderTasks = () => {
    if (tasks.data === undefined || successes.data === undefined) {
      const hasFailed = isReadMissing([tasks, successes]);
      return hasFailed ? (
        <LoadFailure
          onRetry={() => {
            void tasks.refetch();
            void successes.refetch();
          }}
        />
      ) : null;
    }
    const openedTask = knownTasks.find((task) => task.id === place.taskId);
    return (
      <>
        <TaskBoard
          tasks={knownTasks}
          doneTaskIds={doneTaskIds}
          phase={phase}
          now={now}
          view={view}
          onViewChange={showView}
          onOpenTask={openTask}
          onPropose={startProposing}
        />
        {openedTask === undefined ? null : (
          <TaskDetailSheet
            key={openedTask.id}
            task={openedTask}
            isDone={doneTaskIds.has(openedTask.id)}
            reader={{ memberId: member.id, isAdmin: member.isAdmin, phase, now }}
            onDeclare={() => {
              navigateTo({ ...openScreen('declare'), taskId: openedTask.id });
            }}
            onClose={() => {
              closeInPlace({ ...place, taskId: null });
            }}
          />
        )}
      </>
    );
  };

  return (
    <PageBody>
      <PageHeader title={t('screen.tasks')}>
        {isOver ? null : (
          <>
            <span className="lg:hidden">
              <Button
                variant="strong"
                size="icon"
                aria-label={t('tasks.propose')}
                title={t('tasks.propose')}
                onClick={startProposing}
              >
                <Icon name="add" className="size-6.5" strokeWidth={2.5} />
              </Button>
            </span>
            <span className="hidden lg:block">
              <Button variant="strong" onClick={startProposing}>
                <Icon name="add" className="size-5.5" strokeWidth={2.5} />
                {t('tasks.propose')}
              </Button>
            </span>
          </>
        )}
      </PageHeader>
      {renderTasks()}
      {isProposing ? (
        <Sheet title={t('tasks.propose')} onClose={stopProposing}>
          <ProposeTaskForm
            tasks={knownTasks}
            doneTaskIds={doneTaskIds}
            now={now}
            onOpenTask={(taskId) => {
              stopProposing();
              openTask(taskId);
            }}
            onGiveUp={stopProposing}
            onProposed={() => {
              stopProposing();
              showView('voting');
            }}
          />
        </Sheet>
      ) : null}
    </PageBody>
  );
}
