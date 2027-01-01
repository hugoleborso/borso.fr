import clsx from 'clsx';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock-store';
import { formatEditionYear } from '../../lib/formatters.utils';
import {
  navigate,
  readPathname,
  readServerPathname,
  subscribeLocation,
} from '../../lib/navigation';
import { useSignedInAccount } from '../../lib/queries/auth';
import { useCurrentEdition } from '../../lib/queries/editions';
import { parseRoute } from '../../routes/route.core';
import { BrandLogo } from '../atoms/BrandLogo';
import { Icon, type IconName } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { LanguageToggle } from '../atoms/LanguageToggle';
import {
  APP_TABS,
  type AppTab,
  PATH_BY_TAB,
  selectActiveTab,
  selectAppTabState,
} from './app-tabs.core';
import { LegalTextLink } from './LegalTextLink';
import { isEditionLive, selectRacingEdition } from './spectator.core';

const HOME_PATH = '/';
const ADMIN_PATH = '/admin';
const LOGO_WIDTH_PX = 48;
const BOTTOM_TAB_ICON_SIZE_PX = 24;
const DESKTOP_TABS: readonly AppTab[] = ['course', 'live', 'archives'];

const LABEL_KEY_BY_TAB = {
  course: 'nav.race',
  live: 'nav.live',
  archives: 'nav.archives',
  account: 'nav.account',
} as const satisfies Readonly<Record<AppTab, string>>;

const ICON_BY_TAB: Readonly<Record<AppTab, IconName>> = {
  course: 'course',
  live: 'live',
  archives: 'archive',
  account: 'account',
};

const DESKTOP_TAB_CLASS =
  'flex h-11 items-center gap-2 border-2 px-1.5 font-mono text-[12px] font-semibold uppercase no-underline lg:px-2.5 lg:text-[13px] lg:tracking-[1px] xl:px-4 xl:tracking-[2px]';

const DESKTOP_TAB_CLASS_BY_STATE = {
  active: 'border-ink bg-accent text-accent-ink',
  inactive: 'border-transparent text-ink',
} as const;

const BOTTOM_TAB_CLASS =
  'flex min-h-11 flex-col items-center justify-center gap-1 with-offer:short:gap-0 font-mono text-[11px] font-semibold uppercase tracking-[1px] no-underline';

const BOTTOM_TAB_CLASS_BY_STATE = {
  active: 'text-accent shadow-[inset_0_3px_0_var(--color-accent)]',
  inactive: 'text-ink',
} as const;

function goTo(path: string) {
  return (event: { preventDefault: () => void }) => {
    event.preventDefault();
    navigate(path);
  };
}

interface TabLinkProps {
  readonly tab: AppTab;
  readonly activeTab: AppTab | null;
}

function DesktopTab({ tab, activeTab }: TabLinkProps) {
  const { t } = useTranslation();
  const state = selectAppTabState(activeTab, tab);
  return (
    <a
      href={PATH_BY_TAB[tab]}
      aria-current={state === 'active' ? 'page' : undefined}
      className={clsx(DESKTOP_TAB_CLASS, DESKTOP_TAB_CLASS_BY_STATE[state])}
      onClick={goTo(PATH_BY_TAB[tab])}
    >
      <span className="hidden lg:block">
        <Icon name={ICON_BY_TAB[tab]} />
      </span>
      {t(LABEL_KEY_BY_TAB[tab])}
    </a>
  );
}

function BottomTab({ tab, activeTab }: TabLinkProps) {
  const { t } = useTranslation();
  const state = selectAppTabState(activeTab, tab);
  return (
    <a
      href={PATH_BY_TAB[tab]}
      aria-current={state === 'active' ? 'page' : undefined}
      className={clsx(BOTTOM_TAB_CLASS, BOTTOM_TAB_CLASS_BY_STATE[state])}
      data-testid={`tab-${tab}`}
      onClick={goTo(PATH_BY_TAB[tab])}
    >
      <Icon name={ICON_BY_TAB[tab]} size={BOTTOM_TAB_ICON_SIZE_PX} />
      <span>{t(LABEL_KEY_BY_TAB[tab])}</span>
    </a>
  );
}

// @FollowsBlueprint organism-shell
export function NavigationBar() {
  const { t } = useTranslation();
  const pathname = useSyncExternalStore(subscribeLocation, readPathname, readServerPathname);
  const currentEdition = useCurrentEdition();
  const signedIn = useSignedInAccount();
  const edition = currentEdition.data?.edition ?? null;
  const isRacing = selectRacingEdition(edition) !== null;
  // eslint-disable-next-line borso/no-default-on-unread-data -- the organiser link is only drawn, no sentence says who is not one
  const isOrganiser = signedIn.data?.account?.isOrganiser ?? false;
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const activeTab = selectActiveTab(parseRoute(pathname).name, isRacing);
  const editionYear = formatEditionYear(edition?.startsAt ?? null, new Date(nowMs));
  return (
    <>
      <header className="z-5 flex h-[60px] short:h-12 with-offer:short:h-11 shrink-0 items-center justify-between gap-3 max-[374px]:gap-1 border-b-2 border-ink bg-bg/92 pr-3 pl-2 md:h-[72px] md:justify-start md:gap-3 md:pr-4 md:pl-5 xl:gap-7 xl:pr-8 print:hidden">
        <a
          href={HOME_PATH}
          aria-label={t('nav.home')}
          className="flex min-h-11 items-center gap-2 text-ink no-underline"
          onClick={goTo(HOME_PATH)}
        >
          <BrandLogo width={LOGO_WIDTH_PX} label={t('nav.brand')} />
          <span className="font-mono text-[12px] font-semibold tracking-[2px] md:text-[13px]">
            {editionYear}
          </span>
        </a>
        <nav aria-label={t('nav.main')} className="hidden gap-2 md:flex">
          {DESKTOP_TABS.map((tab) => (
            <DesktopTab key={tab} tab={tab} activeTab={activeTab} />
          ))}
        </nav>
        <span className="hidden md:block md:flex-1" />
        <Show when={isEditionLive(edition, nowMs)}>
          <span className="flex items-center gap-1.5 border-2 border-ink bg-accent px-2.5 py-1.5 max-[374px]:px-1.5 md:max-xl:hidden font-mono text-[11px] font-semibold uppercase tracking-[2px] max-[374px]:tracking-normal text-accent-ink">
            <span aria-hidden="true" className="block h-2 w-2 rounded-full bg-accent-ink" />
            {t('spectator.live')}
          </span>
        </Show>
        <div className="flex items-center gap-1 md:gap-2">
          <LegalTextLink document="privacy" look="header">
            {t('nav.privacy')}
          </LegalTextLink>
          <LanguageToggle />
          <Show when={isOrganiser}>
            <a
              href={ADMIN_PATH}
              className="hidden h-11 items-center border-2 border-ink bg-card px-1.5 font-mono text-[12px] font-semibold uppercase text-ink no-underline md:flex lg:px-2.5 lg:text-[13px] lg:tracking-[1px] xl:px-4 xl:tracking-[2px]"
              onClick={goTo(ADMIN_PATH)}
            >
              {t('account.organiser-space')}
            </a>
          </Show>
          <div className="hidden md:flex">
            <DesktopTab tab="account" activeTab={activeTab} />
          </div>
        </div>
      </header>
      <nav
        aria-label={t('nav.main')}
        className="pinned inset-x-0 bottom-0 z-5 grid h-(--bottom-navigation) grid-cols-4 border-t-2 border-ink bg-card group-has-[[data-hides-bottom-navigation]]/app:hidden md:hidden while-typing:hidden print:hidden"
      >
        {APP_TABS.map((tab) => (
          <BottomTab key={tab} tab={tab} activeTab={activeTab} />
        ))}
      </nav>
    </>
  );
}
