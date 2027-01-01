import { type ReactNode, useSyncExternalStore } from 'react';
import { FirstReadNote } from './components/organisms/FirstReadNote';
import { NavigationBar } from './components/organisms/NavigationBar';
import { readPathname, readServerPathname, subscribeLocation } from './lib/navigation';
import { AccountPage } from './routes/AccountPage';
import { AdminPage } from './routes/AdminPage';
import { ArchivedRacePage } from './routes/ArchivedRacePage';
import { ArchivesPage } from './routes/ArchivesPage';
import { ConfirmationPage } from './routes/ConfirmationPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { PaymentPage } from './routes/PaymentPage';
import { PrivacyPage } from './routes/PrivacyPage';
import { ReceiptPage } from './routes/ReceiptPage';
import { parseRoute, type RouteName } from './routes/route.core';
import { RunnerProfilePage } from './routes/RunnerProfilePage';
import { ShotgunPage } from './routes/ShotgunPage';
import { SpectatorPage } from './routes/SpectatorPage';
import { TeamJoinPage } from './routes/TeamJoinPage';
import { TeamPage } from './routes/TeamPage';
import { WaiverPage } from './routes/WaiverPage';

interface PageProps {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly teamCode: string;
}

// @FollowsBlueprint component-lookup-table
const PAGE_BY_ROUTE: Readonly<Record<RouteName, (props: PageProps) => ReactNode>> = {
  spectator: () => <SpectatorPage />,
  admin: () => <AdminPage />,
  archives: () => <ArchivesPage />,
  'archived-race': ({ editionSlug }) => (
    <ArchivedRacePage key={editionSlug} editionSlug={editionSlug} />
  ),
  account: () => <AccountPage />,
  runner: ({ editionSlug, runnerSlug }) => (
    <RunnerProfilePage
      key={`${editionSlug}/${runnerSlug}`}
      editionSlug={editionSlug}
      runnerSlug={runnerSlug}
    />
  ),
  shotgun: () => <ShotgunPage />,
  payment: () => <PaymentPage />,
  confirmation: () => <ConfirmationPage />,
  receipt: () => <ReceiptPage />,
  team: () => <TeamPage />,
  'team-join': ({ teamCode }) => <TeamJoinPage key={teamCode} teamCode={teamCode} />,
  waiver: () => <WaiverPage />,
  privacy: () => <PrivacyPage />,
  'not-found': () => <NotFoundPage />,
};

export function App() {
  const pathname = useSyncExternalStore(subscribeLocation, readPathname, readServerPathname);
  const route = parseRoute(pathname);
  const Page = PAGE_BY_ROUTE[route.name];

  return (
    <div className="group/app flex h-svh min-h-[540px] with-offer:min-[375px]:max-sm:min-h-[496px] flex-col bg-bg [--bottom-navigation:68px] with-offer:short:[--bottom-navigation:48px] pb-(--bottom-navigation) max-[374px]:min-h-[770px] with-offer:max-[374px]:min-h-[726px] has-[[data-hides-bottom-navigation]]:pb-0 md:pb-0 print:h-auto print:min-h-0 print:pb-0">
      <NavigationBar />
      <main className="flex min-h-0 flex-1 flex-col">
        <FirstReadNote key={pathname} route={route} />
        <Page
          editionSlug={route.editionSlug}
          runnerSlug={route.runnerSlug}
          teamCode={route.teamCode}
        />
      </main>
    </div>
  );
}
