/** @Feature standings */

import { useTranslation } from 'react-i18next';
import type { Competition, SignedInMember } from '../../lib/queries/account.queries';
import { useTasks } from '../../lib/queries/tasks.queries';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { PageBody } from '../atoms/PageBody';
import { countDaysLeft, countReadyTasks } from './countdown-panel.core';
import { GoalStarburst } from './GoalStarburst';

interface CountdownPanelProps {
  readonly member: SignedInMember;
  readonly competition: Competition;
  readonly onOpenTasks: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function CountdownPanel({ member, competition, onOpenTasks }: CountdownPanelProps) {
  const { t } = useTranslation();
  const tasks = useTasks();
  const daysLeft = countDaysLeft(competition.now, competition.startsAt);
  const readyTasks = countReadyTasks(tasks.data?.tasks ?? []);

  return (
    <div className="flex flex-auto flex-col overflow-x-clip">
      <div className="relative flex min-h-104 flex-auto items-center">
        <span
          aria-hidden="true"
          className="absolute inset-x-[-10%] top-1/2 h-60 -translate-y-1/2 -rotate-4 bg-brick lg:h-84"
        />
        <PageBody>
          <h1 className="relative my-auto -rotate-4 pl-5 font-display text-[13.5rem] leading-none text-paper lg:pl-0 lg:text-[19rem] lg:leading-none">
            <span aria-hidden="true">{t('standings.countdown', { days: daysLeft })}</span>
            <span className="sr-only">{t('standings.countdown-label', { count: daysLeft })}</span>
          </h1>
        </PageBody>
        <p className="absolute top-6 left-5 text-[1.0625rem] leading-tight font-bold lg:hidden">
          {member.pseudo}
        </p>
        <span className="absolute right-5 bottom-0 lg:right-16 lg:bottom-6">
          <GoalStarburst goalPoints={member.goalPoints} phase={competition.phase} />
        </span>
      </div>
      <PageBody>
        <ul className="mt-6">
          <ListRow
            leading={<Icon name="tasks" className="size-7 shrink-0" />}
            title={t('standings.ready-tasks', { count: readyTasks })}
            end={readyTasks}
            onOpen={onOpenTasks}
          />
        </ul>
      </PageBody>
    </div>
  );
}
