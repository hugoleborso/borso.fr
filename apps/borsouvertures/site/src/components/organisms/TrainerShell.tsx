import { Suspense } from 'react';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { OpeningsLoadingPanel } from '@/components/molecules/OpeningsLoadingPanel';
import { SyncPausedBanner } from '@/components/molecules/SyncPausedBanner';
import { TabBar } from '@/components/molecules/TabBar';
import type { ComponentByFlag, ValueByFlag } from '@/lib/componentTable.types';
import {
  type AppTab,
  hasRoomForABand,
  hasRoomForTheNavigation,
  selectActiveTab,
  selectTabScreen,
} from '@/navigation/app-screen.core';
import { openScreen, useAppScreen } from '@/navigation/navigation.store';
import { useSyncStatus } from '@/review/sync.store';
import { AppScreens } from './AppScreens';
import { TopBar } from './TopBar';

const SCREEN_CLASS =
  // eslint-disable-next-line borso/no-vertical-scroll-container -- scrolls the one list of a screen, such as the games, while the page itself never scrolls, so a turned iPhone places every bar at once
  'flex flex-col h-full overflow-x-hidden overflow-y-auto overscroll-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] has-[[data-board-stage]]:p-0 outline-none ' +
  'not-has-[[data-coach-scene],[data-board-stage]]:[scrollbar-gutter:stable_both-edges] ' +
  '[@media(min-height:45rem)]:has-[[data-coach-scene]]:[container:screen/size] ' +
  'max-roomy:has-[[data-coach-scene]]:[container:screen/size] ' +
  'has-[[data-one-screen]]:[container:screen/size]';

const SHELL_CLASS =
  'has-[[data-one-screen]]:min-h-0 flex flex-col flex-1 w-full max-w-5xl mx-auto px-4 pb-[calc(var(--spacing-tab-bar)+1.5rem)] roomy:px-6 ' +
  'has-[[data-board-stage]]:max-w-none has-[[data-board-stage]]:p-0! has-[[data-board-stage]]:[&>:not(main)]:hidden ' +
  'sideways:has-[[data-coach-scene]]:[&>[data-band]]:z-11 sideways:has-[[data-coach-scene]]:[&>[data-band]]:w-fit sideways:has-[[data-coach-scene]]:[&>[data-band]]:h-11 ' +
  'sideways:has-[[data-coach-scene]]:[&>[data-band]]:py-0 sideways:has-[[data-coach-scene]]:[&>[data-band]]:-mt-11.5 sideways:has-[[data-coach-scene]]:[&>[data-band]]:mb-0.5 sideways:has-[[data-coach-scene]]:[&>[data-band]]:mr-14';

const SHELL_CLASS_BY_ROOM: ValueByFlag<string> = {
  true: SHELL_CLASS,
  false: SHELL_CLASS + ' [--spacing-tab-bar:0px]',
};

const TOP_BY_ROOM: ComponentByFlag<Record<string, never>> = {
  true: TopBar,
  false: EmptySlot,
};

function ScreenTabs() {
  const screen = useAppScreen();
  return <TabBar activeTab={selectActiveTab(screen)} onSelect={openTab} />;
}

function focusForTheKeyboard(shell: HTMLElement | null): void {
  shell?.focus({ preventScroll: true });
}

function openTab(tab: AppTab): void {
  openScreen(selectTabScreen(tab));
  focusForTheKeyboard(document.querySelector<HTMLElement>('[data-app-scroll]'));
}

const TABS_BY_ROOM: ComponentByFlag<Record<string, never>> = {
  true: ScreenTabs,
  false: EmptySlot,
};

// @FollowsBlueprint organism-shell
export function TrainerShell() {
  const screen = useAppScreen();
  const isSyncPaused = useSyncStatus() === 'paused' && hasRoomForABand(screen);
  const room = `${hasRoomForTheNavigation(screen)}` as const;
  const TopSlot = TOP_BY_ROOM[room];
  const TabsSlot = TABS_BY_ROOM[room];
  return (
    <div ref={focusForTheKeyboard} tabIndex={-1} data-app-scroll className={SCREEN_CLASS}>
      <div className={SHELL_CLASS_BY_ROOM[room]}>
        <TopSlot />
        {isSyncPaused ? <SyncPausedBanner /> : null}
        <main className="flex flex-col flex-1 gap-5 has-[[data-one-screen]]:min-h-0">
          <Suspense fallback={<OpeningsLoadingPanel />}>
            <AppScreens />
          </Suspense>
        </main>
        <TabsSlot />
      </div>
    </div>
  );
}
