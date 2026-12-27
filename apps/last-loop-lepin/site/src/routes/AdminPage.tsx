import clsx from 'clsx';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Card, CardBody } from '../components/atoms/Card';
import { ErrorText } from '../components/atoms/ErrorText';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import type { AdminErrorMessage } from '../components/organisms/admin-errors.core';
import { AdminFailure } from '../components/organisms/AdminFailure';
import {
  ADMIN_TABS,
  type AdminTabName,
  type EditionPanelTab,
  isPasswordResetAlone,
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
import { OrganiserSignOutButton } from '../components/organisms/OrganiserSignOutButton';
import { RegistrationConfigPanel } from '../components/organisms/RegistrationConfigPanel';
import { RegistrationsPanel } from '../components/organisms/RegistrationsPanel';
import { RunnerAdminPanel } from '../components/organisms/RunnerAdminPanel';
import { SetupPanel } from '../components/organisms/SetupPanel';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount, useSignOut } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useStandings } from '../lib/queries/standings';
import type { RaceEditionDto, RankedRunnerDto } from '../lib/race.types';
import { countStandingRunners } from '../lib/runner-status.utils';

const EMPTY_RANKED: readonly RankedRunnerDto[] = [];

interface EditionTabProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly locale: string;
  readonly now: Date;
  readonly signedInEmail: string;
  readonly isFinishPrompted: boolean;
}

// @FollowsBlueprint component-lookup-table
const PANEL_BY_TAB: Readonly<Record<EditionPanelTab, (props: EditionTabProps) => ReactNode>> = {
  config: ({ edition, locale, signedInEmail }) => (
    <RegistrationConfigPanel edition={edition} locale={locale} signedInEmail={signedInEmail} />
  ),
  registrations: ({ edition, locale }) => <RegistrationsPanel edition={edition} locale={locale} />,
  runners: ({ edition }) => <RunnerAdminPanel edition={edition} />,
  punch: ({ edition, ranked, now, isFinishPrompted }) => (
    <div className="contents short:*:gap-0.5" data-hides-bottom-navigation>
      <PunchPanel edition={edition} ranked={ranked} now={now} isFinishPrompted={isFinishPrompted} />
    </div>
  ),
  'did-not-finish': ({ edition, ranked, isFinishPrompted }) => (
    <DidNotFinishPanel edition={edition} ranked={ranked} isFinishPrompted={isFinishPrompted} />
  ),
  corrections: ({ edition }) => <CorrectionPanel edition={edition} />,
};

// @FollowsBlueprint route-list-page
export function AdminPage() {
  const { t, i18n } = useTranslation();
  const signedIn = useSignedInAccount();
  const signOut = useSignOut();
  const account = signedIn.data?.account ?? null;
  const isOrganiser = account?.isOrganiser ?? false;
  const [chosenTab, setTab] = useState<AdminTabName | null>(null);
  const [raceFailure, setRaceFailure] = useState<AdminErrorMessage | null>(null);
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const tab = chosenTab ?? selectOpeningAdminTab(edition);
  const standings = useStandings(edition?.slug ?? '');
  const ranked = standings.data?.standings.ranked ?? EMPTY_RANKED;
  const relayRanked = standings.data?.standings.relayRanked ?? EMPTY_RANKED;
  const rankedWithRelays = [...ranked, ...relayRanked];
  const editionNeedingFinish = selectEditionNeedingFinish(
    edition,
    rankedWithRelays.length,
    countStandingRunners(rankedWithRelays),
  );
  const failureOutsidePrompt = editionNeedingFinish === null ? raceFailure : null;
  const isPasswordResetOnly = isPasswordResetAlone(tab, edition !== null);
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const now = new Date(nowMs);

  return (
    <>
      <Show when={signedIn.isSuccess && account === null}>
        <Screen>
          <SignInPanel place="admin" />
        </Screen>
      </Show>
      <Show when={account !== null && !isOrganiser}>
        <Screen>
          <Card>
            <CardBody className="text-ink-3">{t('admin.not-organiser')}</CardBody>
          </Card>
        </Screen>
      </Show>
      <Show when={isOrganiser}>
        <Screen width="full">
          <nav className={NAVIGATION_LIST_CLASS}>
            {ADMIN_TABS.map((entry) => (
              <button
                key={entry.name}
                aria-pressed={entry.name === tab}
                type="button"
                className={clsx(
                  NAVIGATION_ITEM_CLASS,
                  NAVIGATION_ITEM_CLASS_BY_STATE[selectTabState(tab, entry.name)],
                )}
                onClick={() => {
                  setTab(entry.name);
                  setRaceFailure(null);
                }}
              >
                {t(entry.labelKey)}
              </button>
            ))}
            <OrganiserSignOutButton
              isPending={signOut.isPending}
              onSignOut={() => {
                signOut.mutate();
              }}
            />
          </nav>
          <Show when={signOut.isError}>
            <ErrorText>{t('registration.error.generic')}</ErrorText>
          </Show>
          {listPresent(editionNeedingFinish).map((closingEdition) => (
            <FinishRacePrompt
              key={closingEdition.slug}
              edition={closingEdition}
              totalRunners={rankedWithRelays.length}
              failure={raceFailure}
              onFailureChange={setRaceFailure}
            />
          ))}

          <Show when={tab === 'setup'}>
            <SetupPanel
              currentEdition={edition}
              locale={i18n.language}
              now={now}
              failure={failureOutsidePrompt}
              onFailureChange={setRaceFailure}
            />
          </Show>

          <Show when={tab !== 'setup'}>
            <AdminFailure failure={failureOutsidePrompt} />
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
                  isFinishPrompted={editionNeedingFinish !== null}
                />
              );
            }),
          )}

          <Show when={isPasswordResetOnly}>
            <PasswordResetCard place="page" />
          </Show>
        </Screen>
      </Show>
    </>
  );
}
