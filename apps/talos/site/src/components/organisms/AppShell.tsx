import { type JSX, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { Spinner } from '../atoms/Spinner';
import { OfflineBanner } from '../molecules/OfflineBanner';
import { useIsOnline } from '../molecules/online-status.hook';
import { useToday } from '../../lib/queries/today.queries';
import { TODO_LIST_ROUTES } from '../../lib/wikilinks.core';
import { type BottomTab, BottomTabBar } from './BottomTabBar';
import { ActionSheet } from './ActionSheet';
import { TalkToTalosLink } from './TalkToTalosLink';
import { LEARNINGS_PATH } from './learning-board.core';
import { PROPOSALS_PATH } from './proposal-board.core';
import { ToastViewport } from './ToastViewport';

const TABS: readonly BottomTab[] = [
  { to: '/', labelKey: 'nav.today', icon: 'today' },
  {
    to: TODO_LIST_ROUTES.main,
    labelKey: 'nav.todo',
    icon: 'todo',
    aliases: [TODO_LIST_ROUTES.work],
  },
  { to: PROPOSALS_PATH, labelKey: 'nav.proposals', icon: 'proposals', aliases: [LEARNINGS_PATH] },
  { to: '/brain', labelKey: 'nav.brain', icon: 'brain' },
];

// @FollowsBlueprint organism-shell
export function AppShell(): JSX.Element {
  const { t } = useTranslation();
  const location = useLocation();
  const isOnline = useIsOnline();
  const today = useToday();
  return (
    <div
      className={composeClassName(
        'min-h-dvh bg-bg text-ink pt-[env(safe-area-inset-top)] [--tab-bar-room:5rem] short:[--tab-bar-room:4.5rem]',
        '[--screen-frame-height:max(27.25rem,calc(100svh-var(--tab-bar-room)-var(--offline-banner-height,0px)-env(safe-area-inset-top)-env(safe-area-inset-bottom)))]',
        isOnline
          ? undefined
          : '[--offline-banner-height:3.25rem] short:[--offline-banner-height:1.625rem]',
      )}
    >
      {isOnline ? null : <OfflineBanner />}
      <main className="max-w-[640px] mx-auto px-4 pb-[calc(var(--tab-bar-room)+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <Suspense
          fallback={
            <div className="flex justify-center py-16">
              <Spinner label={t('common.loading')} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <ToastViewport />
      <ActionSheet />
      <BottomTabBar
        tabs={TABS}
        activePath={location.pathname}
        badgeDestination={PROPOSALS_PATH}
        // eslint-disable-next-line borso/no-default-on-unread-data -- the badge is not drawn at zero
        badgeCount={today.data?.pendingProposalCount ?? 0}
        trailing={<TalkToTalosLink />}
      />
    </div>
  );
}
