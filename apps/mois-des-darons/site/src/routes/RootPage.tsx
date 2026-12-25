import type { ScreenName } from '../lib/navigation.core';
import { type ComponentType, useState } from 'react';
import { AppShell } from '../components/organisms/AppShell';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { useAddressQuery, usePlace } from '../lib/navigation.store';
import { useMe } from '../lib/queries/account.queries';
import { BoardsPage } from './BoardsPage';
import { ConsentPage } from './ConsentPage';
import { DeclarePage } from './DeclarePage';
import { EntrancePage } from './EntrancePage';
import { FeedPage } from './FeedPage';
import { GoalInvitationPage } from './GoalInvitationPage';
import { MePage } from './MePage';
import { selectRootView } from './root-page.core';
import type { ScreenPageProps } from './screen-page.types';
import { StandingsPage } from './StandingsPage';
import { TasksPage } from './TasksPage';

const PAGE_BY_SCREEN: Readonly<Record<ScreenName, ComponentType<ScreenPageProps>>> = {
  standings: StandingsPage,
  tasks: TasksPage,
  declare: DeclarePage,
  feed: FeedPage,
  me: MePage,
  assistant: MePage,
  boards: BoardsPage,
};

// @FollowsBlueprint route-one-screen-at-a-time
export function RootPage() {
  const session = useMe();
  const { screen } = usePlace();
  const query = useAddressQuery();
  const [isGoalAsked, setIsGoalAsked] = useState(false);

  if (session.data === undefined) {
    return (
      <main aria-busy={session.isPending} className="flex min-h-svh flex-col">
        {session.isError ? <LoadFailure onRetry={() => void session.refetch()} /> : null}
      </main>
    );
  }

  const { member, competition } = session.data;
  if (member === null) {
    return (
      <EntrancePage
        onSignedUp={() => {
          setIsGoalAsked(true);
        }}
      />
    );
  }

  const rootView = selectRootView({ query, isGoalAsked, phase: competition.phase });
  if (rootView === 'consent') return <ConsentPage member={member} query={query} />;
  if (rootView === 'goal') {
    return (
      <GoalInvitationPage
        isLockedAtOnce={competition.phase === 'running'}
        onLeave={() => {
          setIsGoalAsked(false);
        }}
      />
    );
  }

  const Page = PAGE_BY_SCREEN[screen];
  return (
    <AppShell screen={screen} phase={competition.phase}>
      <Page member={member} competition={competition} />
    </AppShell>
  );
}
