import { AppShell } from '@site/components/organisms/AppShell';
import { NotFoundScreen } from '@site/components/organisms/NotFoundScreen';
import type { Screen } from '@site/lib/navigation.core';
import { lazy, Suspense } from 'react';
import { AccountPage } from './AccountPage';
import { CreatePage } from './CreatePage';
import { GamePage } from './GamePage';
import { GroupsPage } from './GroupsPage';
import { HistoryPage } from './HistoryPage';
import { HomePage } from './HomePage';
import { SettingsPage } from './SettingsPage';

const isDevelopment = import.meta.env.DEV;

const BoardPreviewPage = isDevelopment
  ? lazy(async () => {
      const preview = await import('../components/organisms/BoardPreviewPage');
      return { default: preview.BoardPreviewPage };
    })
  : null;

const BOARD_PREVIEW_PARAMETER = 'board';

function renderScreen(screen: Screen) {
  if (screen.name === 'game') return <GamePage code={screen.code} />;
  if (screen.name === 'create-rules') return <CreatePage step="rules" />;
  if (screen.name === 'create-seats') return <CreatePage step="seats" />;
  if (screen.name === 'account') return <AccountPage search={screen.search} />;
  if (screen.name === 'settings') return <SettingsPage />;
  if (screen.name === 'groups') return <GroupsPage groupId={null} />;
  if (screen.name === 'group') return <GroupsPage groupId={screen.groupId} />;
  if (screen.name === 'home') return <HomePage />;
  if (screen.name === 'not-found') return <NotFoundScreen />;
  return <HistoryPage view={screen} />;
}

function surfaceOf(screen: Screen): 'paper' | 'table' {
  return screen.name === 'game' ? 'table' : 'paper';
}

// @FollowsBlueprint organism-shell
export function RootPage() {
  const hasPreviewParameter = new URLSearchParams(window.location.search).has(
    BOARD_PREVIEW_PARAMETER,
  );
  if (hasPreviewParameter && BoardPreviewPage !== null) {
    return (
      <Suspense>
        <BoardPreviewPage />
      </Suspense>
    );
  }
  return <AppShell renderScreen={renderScreen} surfaceOf={surfaceOf} />;
}
