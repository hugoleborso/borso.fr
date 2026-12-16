/** @Feature concert-registrations */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { iconButtonVariants } from '../../components/atoms/button.variants';
import { Icon } from '../../components/atoms/Icon';
import { PragmaMark } from '../../components/atoms/PragmaMark';
import { EmptyState } from '../../components/molecules/EmptyState';
import { ConcertSignUpCard } from '../../components/organisms/ConcertSignUpCard';
import { readInstallContext } from '../../lib/display-mode.adapter';
import { useUpcomingConcerts } from '../../lib/queries/concert-registrations.queries';
import { DEFAULT_POST_LOGIN_PATH } from '../login.core';

const PRAGMA_INSTAGRAM_URL = 'https://www.instagram.com/pragma.musik/';

function NextConcert(): JSX.Element {
  const { t } = useTranslation();
  const upcoming = useUpcomingConcerts();
  if (upcoming.isPending) {
    return <p className="m-0 text-meta italic text-ink-soft">{t('common.loading')}</p>;
  }
  if (upcoming.isError) {
    return (
      <EmptyState
        icon="warn"
        action={
          <Button icon="refresh" variant="secondary" onClick={() => void upcoming.refetch()}>
            {t('audience.refresh')}
          </Button>
        }
      >
        {t('concerts.loadFailed')}
      </EmptyState>
    );
  }
  const [nextConcert] = upcoming.data.concerts;
  if (nextConcert === undefined) {
    return <EmptyState icon="calendar">{t('concerts.empty')}</EmptyState>;
  }
  return <ConcertSignUpCard key={nextConcert.sessionId} concert={nextConcert} />;
}

// @FollowsBlueprint route-list-page
export function ConcertsLandingPage(): JSX.Element {
  const { t } = useTranslation();
  const isInstalledApp = readInstallContext().isStandalone;
  if (isInstalledApp) return <Navigate to={DEFAULT_POST_LOGIN_PATH} replace />;
  return (
    <main className="flex min-h-svh flex-col bg-paper px-4 pt-3.5 pb-28 md:px-12 lg:max-xl:has-[[data-ticket-split=lg]]:px-5 md:pt-5 md:pb-12">
      <header className="flex items-center justify-between">
        <PragmaMark motion="still" className="w-11 md:w-14.5" />
        <h1 className="sr-only">{t('concerts.pageTitle')}</h1>
        <a
          href={PRAGMA_INSTAGRAM_URL}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={t('concerts.instagram')}
          title={t('concerts.instagram')}
          className={iconButtonVariants()}
        >
          <Icon name="instagram" size="lg" />
        </a>
      </header>
      <div className="mt-4 flex flex-auto flex-col md:mt-8 md:items-center md:justify-center">
        <NextConcert />
      </div>
    </main>
  );
}
