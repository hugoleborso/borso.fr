/** @Feature standings */

import { useTranslation } from 'react-i18next';
import type { Competition, SignedInMember } from '../../lib/queries/account.queries';
import type { WaitingMember } from '../../lib/queries/standings.queries';
import { useBoards } from '../../lib/queries/boards.queries';
import { useTasks } from '../../lib/queries/tasks.queries';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';
import { PageBody } from '../atoms/PageBody';
import { countDaysLeft, countReadyTasks } from './countdown-panel.core';
import { GoalList } from './GoalList';
import { GoalStarburst } from './GoalStarburst';

interface CountdownPanelProps {
  readonly member: SignedInMember;
  readonly competition: Competition;
  readonly waiting: readonly WaitingMember[];
  readonly onOpenTasks: () => void;
  readonly onOpenBoards: () => void;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function CountdownPanel({
  member,
  competition,
  waiting,
  onOpenTasks,
  onOpenBoards,
}: CountdownPanelProps) {
  const { t } = useTranslation();
  const tasks = useTasks();
  const boards = useBoards();
  const daysLeft = countDaysLeft(competition.now, competition.startsAt);
  const readyTasks = countReadyTasks(tasks.data?.tasks ?? []);

  return (
    <div className="flex min-h-[calc(20rem+var(--row-height)*2)] grow basis-0 flex-col overflow-x-clip lg:min-h-[32.125rem]">
      <div className="relative flex min-h-[min(17.5rem-var(--shell-shortage)*0.6,max(10.5rem,var(--screen-height)-var(--bar-height)-var(--row-height)*2-9.5rem))] flex-auto items-center lg:min-h-[clamp(20rem,100svh-24.5rem,27rem)]">
        <span
          aria-hidden="true"
          className="absolute inset-x-[-10%] top-[58%] h-[calc(11.5rem-var(--shell-shortage)*0.4)] -translate-y-1/2 -rotate-4 bg-brick lg:top-1/2 lg:h-76"
        />
        <PageBody>
          <h1 className="relative top-5 my-auto lg:top-0 -rotate-4 pl-5 font-display text-[length:calc(10rem-var(--shell-shortage)*0.35)] leading-none text-paper lg:pl-0 lg:text-[17rem] lg:leading-none">
            <span aria-hidden="true">{t('standings.countdown', { days: daysLeft })}</span>
            <span className="sr-only">{t('standings.countdown-label', { count: daysLeft })}</span>
          </h1>
        </PageBody>
        <p className="absolute top-[calc(1.5rem-var(--shell-shortage)*0.08)] left-5 text-[1.0625rem] leading-tight font-bold lg:hidden">
          {member.pseudo}
        </p>
        <span className="absolute right-5 bottom-0 [--burst-size:clamp(5rem,var(--score-height)-1rem,7.75rem)] lg:right-16 lg:bottom-6">
          <GoalStarburst goalPoints={member.goalPoints} phase={competition.phase} />
        </span>
      </div>
      <PageBody>
        <div className="relative mt-3 flex min-h-0 flex-col lg:mt-0 lg:grid lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <ul>
            <ListRow
              leading={<Icon name="tasks" className="size-7 shrink-0" />}
              title={t('standings.ready-tasks', { count: readyTasks })}
              end={tasks.data === undefined ? undefined : readyTasks}
              onOpen={onOpenTasks}
            />
            <ListRow
              leading={<Icon name="boards" className="size-7 shrink-0" />}
              title={t('screen.boards')}
              end={boards.data?.boards.length}
              onOpen={onOpenBoards}
            />
          </ul>
          <GoalList members={waiting} ownMemberId={member.id} />
        </div>
      </PageBody>
    </div>
  );
}
