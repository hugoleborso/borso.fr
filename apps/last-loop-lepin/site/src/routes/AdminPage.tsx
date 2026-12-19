import clsx from 'clsx';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Card, CardBody } from '../components/atoms/Card';
import { Show } from '../components/atoms/Show';
import {
  ADMIN_TABS,
  type AdminTabName,
  type EditionPanelTab,
  isTabBlockedByMissingEdition,
  selectEditionNeedingFinish,
  selectEditionPanelTab,
  selectOpeningAdminTab,
  selectTabState,
} from '../components/organisms/admin-tabs.core';
import { CorrectionPanel } from '../components/organisms/CorrectionPanel';
import { DidNotFinishPanel } from '../components/organisms/DidNotFinishPanel';
import { FinishRacePrompt } from '../components/organisms/FinishRacePrompt';
import {
  NAVIGATION_ITEM_CLASS,
  NAVIGATION_ITEM_CLASS_BY_STATE,
  NAVIGATION_LIST_CLASS,
} from '../components/organisms/navigation-styles';
import { PasswordResetCard } from '../components/organisms/PasswordResetCard';
import { PunchPanel } from '../components/organisms/PunchPanel';
import { OrganiserBar } from '../components/organisms/OrganiserBar';
import { RegistrationConfigPanel } from '../components/organisms/RegistrationConfigPanel';
import { RegistrationsPanel } from '../components/organisms/RegistrationsPanel';
import { RunnerAdminPanel } from '../components/organisms/RunnerAdminPanel';
import { SetupPanel } from '../components/organisms/SetupPanel';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useStandings } from '../lib/queries/standings';
import type { RaceEditionDto, RankedRunnerDto } from '../lib/race.types';
import { revealOpenTab } from '../lib/open-tab.adapter';
import { countStandingRunners } from '../lib/runner-status.utils';

const EMPTY_RANKED: readonly RankedRunnerDto[] = [];

interface EditionTabProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly locale: string;
  readonly now: Date;
  readonly signedInEmail: string;
}

// @FollowsBlueprint component-lookup-table
const PANEL_BY_TAB: Readonly<Record<EditionPanelTab, (props: EditionTabProps) => ReactNode>> = {
  config: ({ edition, locale, signedInEmail }) => (
    <RegistrationConfigPanel edition={edition} locale={locale} signedInEmail={signedInEmail} />
  ),
  registrations: ({ edition, locale }) => <RegistrationsPanel edition={edition} locale={locale} />,
  runners: ({ edition }) => <RunnerAdminPanel edition={edition} />,
  punch: ({ edition, ranked, now }) => (
    <div className="contents" data-hides-bottom-navigation>
      <PunchPanel edition={edition} ranked={ranked} now={now} />
    </div>
  ),
  'did-not-finish': ({ edition, ranked }) => (
    <DidNotFinishPanel edition={edition} ranked={ranked} />
  ),
  corrections: ({ edition }) => <CorrectionPanel edition={edition} />,
};

// @FollowsBlueprint route-list-page
export function AdminPage() {
  const { t, i18n } = useTranslation();
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isOrganiser = account?.isOrganiser ?? false;
  const [chosenTab, setTab] = useState<AdminTabName | null>(null);
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const tab = chosenTab ?? selectOpeningAdminTab(edition);
  const standings = useStandings(edition?.slug ?? '');
  const ranked = standings.data?.standings.ranked ?? EMPTY_RANKED;
  const relayRanked = standings.data?.standings.relayRanked ?? EMPTY_RANKED;
  const rankedWithRelays = [...ranked, ...relayRanked];
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const now = new Date(nowMs);

  return (
    <>
      <Show when={signedIn.isSuccess && account === null}>
        <div className="mx-auto flex w-full max-w-[560px] flex-col px-5 pt-[22px] pb-7">
          <SignInPanel place="admin" />
        </div>
      </Show>
      <Show when={account !== null && !isOrganiser}>
        <div className="mx-auto flex w-full max-w-[560px] flex-col px-5 pt-[22px] pb-7">
          <Card>
            <CardBody className="text-ink-3">{t('admin.not-organiser')}</CardBody>
          </Card>
        </div>
      </Show>
      <Show when={isOrganiser}>
        <div className="flex flex-col gap-3 p-6 min-h-0">
          <OrganiserBar />
          {listPresent(
            selectEditionNeedingFinish(edition, ranked.length, countStandingRunners(ranked)),
          ).map((closingEdition) => (
            <FinishRacePrompt
              key={closingEdition.slug}
              edition={closingEdition}
              totalRunners={ranked.length}
            />
          ))}
          <nav className={NAVIGATION_LIST_CLASS}>
            {ADMIN_TABS.map((entry) => (
              <button
                key={entry.name}
                ref={entry.name === tab ? revealOpenTab : undefined}
                type="button"
                className={clsx(
                  NAVIGATION_ITEM_CLASS,
                  NAVIGATION_ITEM_CLASS_BY_STATE[selectTabState(tab, entry.name)],
                )}
                onClick={() => {
                  setTab(entry.name);
                }}
              >
                {t(entry.labelKey)}
              </button>
            ))}
          </nav>

          <Show when={tab === 'setup'}>
            <SetupPanel currentEdition={edition} locale={i18n.language} now={now} />
          </Show>

          <Show when={isTabBlockedByMissingEdition(tab, edition !== null)}>
            <Card>
              <CardBody className="text-ink-3">{t('admin.no-active-edition')}</CardBody>
            </Card>
          </Show>

          {listPresent(edition).map((activeEdition) =>
            listPresent(selectEditionPanelTab(tab)).map((panelTab) => {
              const Panel = PANEL_BY_TAB[panelTab];
              return (
                <Panel
                  key={panelTab}
                  edition={activeEdition}
                  ranked={rankedWithRelays}
                  locale={i18n.language}
                  now={now}
                  signedInEmail={account?.email ?? ''}
                />
              );
            }),
          )}

          <Show when={tab === 'registrations'}>
            <PasswordResetCard />
          </Show>
        </div>
      </Show>
    </>
  );
}
