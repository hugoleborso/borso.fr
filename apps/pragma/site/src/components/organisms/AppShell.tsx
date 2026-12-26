/** @Feature shell */

import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Avatar } from '../atoms/Avatar';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { Overline } from '../atoms/Overline';
import { MEMBER_LOADING_COLOR, memberInitial } from '../atoms/member-palette.utils';
import {
  BREAKPOINT_BELOW_LG,
  useIsMediaQueryMatching,
} from '../molecules/media-query-matching.hook';
import { BottomTabBar } from './BottomTabBar';
import { InstallOffer } from './InstallOffer';
import { OutboxNotices } from './OutboxNotices';
import {
  isInstallOfferGivingWay,
  RETURN_PATH_PARAM,
  selectActiveTab,
  SHELL_TABS,
  type ShellTab,
} from './navigation-active.core';
import { scrollPageToTop } from '../../lib/page-scroll.adapter';
import { useSignedInMember } from '../../lib/queries/me.queries';

/**
 * @Blueprint organism-shell
 * @BlueprintName Application Shell Organism
 * @BlueprintUsage Use for the frame that wraps every routed page: the navigation, the global banners, and the outlet.
 * @BlueprintDescription Maps one readonly array of tabs, declared in a sibling core module, into both the desktop sidebar and the phone's bottom bar, so adding a destination is a data change rather than new markup, and asks a pure function which tab the current path belongs to. The browser's online status and the viewport width both arrive through `useSyncExternalStore` hooks, so the shell holds no state and no effect. Its root pads the top safe area, and the bottom bar the bottom one.
 */
export function AppShell(): JSX.Element {
  const { t } = useTranslation();
  const location = useLocation();
  const isNarrow = useIsMediaQueryMatching(BREAKPOINT_BELOW_LG);
  const signedInMember = useSignedInMember();
  // eslint-disable-next-line borso/no-default-on-unread-data -- a blank name states nothing
  const signedInName = signedInMember.data?.firstName ?? '';
  // eslint-disable-next-line borso/no-default-on-unread-data -- the loading colour stands for an unread member
  const signedInColor = signedInMember.data?.color ?? MEMBER_LOADING_COLOR;
  const isPlayerAlone = isInstallOfferGivingWay(location);
  const activeTab = selectActiveTab(
    location.pathname,
    new URLSearchParams(location.search).get(RETURN_PATH_PARAM),
  );

  return (
    <div className="min-h-(--screen-height) has-[[data-fits-screen]]:h-(--screen-height) cramped-room:h-auto! flex bg-paper text-ink pt-[var(--page-header-height,var(--top-inset))] lg:pt-(--top-inset)">
      <div className="sticky top-[calc(var(--failure-notice-height,0px)+var(--top-inset))] hidden h-[calc(var(--screen-height)-var(--top-inset))] self-start lg:block">
        <nav className="flex h-full w-[232px] min-w-[232px] flex-col gap-3.5 border-r border-rule bg-sunk px-3.5 py-4">
          <div className="px-2 pt-1.5 pb-1">
            <div className="font-display text-display text-ink">{t('appName')}</div>
            <Overline className="mt-0.5">{t('appWordmark')}</Overline>
          </div>
          <div className="flex flex-col gap-px">
            {SHELL_TABS.map((tab) => (
              <SidebarLink
                key={tab.id}
                tab={tab}
                label={t(tab.labelKey)}
                isActive={tab.id === activeTab}
              />
            ))}
          </div>
          <Link
            to="/account"
            onClick={scrollPageToTop}
            className="mt-auto flex items-center gap-2.5 rounded-md bg-leaf p-2 text-ink no-underline shadow-leaf"
          >
            <Avatar
              aria-hidden="true"
              initials={memberInitial(signedInName)}
              color={signedInColor}
              size="md"
            />
            <div className="min-w-0">
              <div className="break-words text-meta font-medium">{signedInName}</div>
              <div className="break-words text-meta text-ink-soft">{t('shell.meVersion')}</div>
            </div>
          </Link>
        </nav>
      </div>

      <main className="flex-1 min-w-0 has-[[data-fits-screen]]:flex has-[[data-fits-screen]]:flex-col has-[[data-fills-screen]]:flex has-[[data-fills-screen]]:flex-col relative pb-[calc(4rem+env(safe-area-inset-bottom))] has-[[data-fits-screen]_[data-bottom-room]]:pb-0 [&_:has([data-bottom-room])]:pb-0! lg:pb-0 stage-landscape:pb-0">
        <OutboxNotices />
        {isPlayerAlone ? null : <InstallOffer />}
        <Outlet />
      </main>

      {isNarrow ? <BottomTabBar tabs={SHELL_TABS} activeTab={activeTab} /> : null}
    </div>
  );
}

interface SidebarLinkProps {
  readonly tab: ShellTab;
  readonly label: string;
  readonly isActive: boolean;
}

function SidebarLink({ tab, label, isActive }: SidebarLinkProps): JSX.Element {
  return (
    <Link
      to={tab.to}
      aria-current={isActive ? 'page' : undefined}
      onClick={scrollPageToTop}
      className={composeClassName(
        'flex min-h-11 items-center gap-2.5 rounded-md px-2.5 py-2 text-body text-ink no-underline transition-colors',
        'hover:bg-hover',
        isActive ? 'bg-leaf font-medium shadow-leaf' : null,
      )}
    >
      <Icon name={tab.icon} size="md" className="text-ink-soft" />
      <span className="flex-1">{label}</span>
    </Link>
  );
}
