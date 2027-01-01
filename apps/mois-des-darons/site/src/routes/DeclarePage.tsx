import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { Icon } from '../components/atoms/Icon';
import { EmptyState } from '../components/molecules/EmptyState';
import { DeclareClosedPanel } from '../components/organisms/DeclareClosedPanel';
import { DeclareSuccessForm } from '../components/organisms/DeclareSuccessForm';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { findOwnWin } from '../components/organisms/won-points-panel.core';
import { WonPointsPanel } from '../components/organisms/WonPointsPanel';
import { useCompetitionNow } from '../lib/countdown.hook';
import { openScreen } from '../lib/navigation.core';
import { navigateTo, replaceWith, usePlace } from '../lib/navigation.store';
import { isReadMissing } from '../lib/queries/failed-reads.core';
import { useSuccesses } from '../lib/queries/successes.queries';
import { useTasks } from '../lib/queries/tasks.queries';
import { listTaskChoices } from '../lib/task-choice.core';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-one-screen-at-a-time
export function DeclarePage({ member, competition }: ScreenPageProps) {
  const { t } = useTranslation();
  const { taskId, successId } = usePlace();
  const tasks = useTasks();
  const successes = useSuccesses();
  const now = useCompetitionNow(competition.now);
  const { phase } = competition;

  if (phase !== 'running') {
    return (
      <DeclareClosedPanel
        phase={phase}
        onLeave={() => {
          navigateTo(openScreen(phase === 'before' ? 'tasks' : 'standings'));
        }}
      />
    );
  }
  if (tasks.data === undefined || successes.data === undefined) {
    const hasFailed = isReadMissing([tasks, successes]);
    const retry = () => {
      void tasks.refetch();
      void successes.refetch();
    };
    return hasFailed ? <LoadFailure onRetry={retry} /> : null;
  }

  const won = findOwnWin(successes.data.successes, successId, member.id);
  if (won !== null) {
    return (
      <WonPointsPanel
        success={won}
        onOpenFeed={() => {
          navigateTo(openScreen('feed'));
        }}
      />
    );
  }

  const choices = listTaskChoices(tasks.data.tasks, successes.data.successes, {
    memberId: member.id,
    now,
  });
  if (choices.length === 0) {
    return (
      <EmptyState icon="tasks" title={t('declare.empty')}>
        <Button
          onClick={() => {
            navigateTo(openScreen('tasks'));
          }}
        >
          <Icon name="tasks" />
          {t('declare.open-tasks')}
        </Button>
      </EmptyState>
    );
  }
  return (
    <DeclareSuccessForm
      choices={choices}
      taskId={taskId}
      onPick={(pickedId) => {
        const openPicked = taskId === null ? navigateTo : replaceWith;
        openPicked({ ...openScreen('declare'), taskId: pickedId });
      }}
      onDeclared={(declared) => {
        replaceWith({ ...openScreen('declare'), successId: declared.id });
      }}
    />
  );
}
