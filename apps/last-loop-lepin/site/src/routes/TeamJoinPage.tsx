import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/atoms/Button';
import { ErrorText } from '../components/atoms/ErrorText';
import { Icon } from '../components/atoms/Icon';
import { MonoNote } from '../components/atoms/MonoNote';
import { PageHeading } from '../components/atoms/PageHeading';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { ShrinkingGap } from '../components/atoms/ShrinkingGap';
import { StubTicket } from '../components/atoms/StubTicket';
import { ActionLink } from '../components/molecules/ActionLink';
import {
  isTeamFull,
  selectRegistrationErrorKey,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { SignInStep } from '../components/organisms/SignInStep';
import { TeamJoinForm } from '../components/organisms/TeamJoinForm';
import { TeamRoster } from '../components/organisms/TeamRoster';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useCurrentWaiver,
  useMyProfile,
  useMyRegistration,
  useTeamByCode,
} from '../lib/queries/registration.queries';

interface TeamJoinPageProps {
  readonly teamCode: string;
}

// @FollowsBlueprint route-detail-page
export function TeamJoinPage({ teamCode }: TeamJoinPageProps) {
  const { t } = useTranslation();
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const settings = usePublicRegistrationSettings(editionSlug);
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const team = useTeamByCode(teamCode, isSignedIn);
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);
  const waiver = useCurrentWaiver();
  const [hasAskedToSignIn, setHasAskedToSignIn] = useState(false);
  const myRegistration = registration.data?.registration ?? null;
  const canJoin = registration.isSuccess && myRegistration === null && profile.isSuccess;

  const isSignedOut = signedIn.isSuccess && account === null;

  return (
    <Screen>
      <Show when={isSignedOut && hasAskedToSignIn}>
        <SignInStep
          onBack={() => {
            setHasAskedToSignIn(false);
          }}
        />
      </Show>
      <Show when={isSignedOut && !hasAskedToSignIn}>
        <PageHeading
          size="compact"
          eyebrow={t('team.join-eyebrow')}
          title={t('team.join-sign-in')}
        />
        <Button
          variant="primary"
          onClick={() => {
            setHasAskedToSignIn(true);
          }}
        >
          <Icon name="account" />
          {t('account.password.sign-in')}
        </Button>
      </Show>
      <Show when={team.isError}>
        <PageHeading eyebrow={t('team.join-eyebrow')} title={t('team.join-not-found')} />
        <ErrorText>{t(selectRegistrationErrorKey(team.error))}</ErrorText>
      </Show>
      {listPresent(team.data?.team).map((joinedTeam) => {
        const roster = (
          <TeamRoster team={joinedTeam} bibLabel={null} origin={globalThis.location.origin} />
        );
        const canFillSeat = canJoin && !isTeamFull(joinedTeam.completeness);
        return (
          <Fragment key={joinedTeam.code}>
            <PageHeading size="compact" eyebrow={t('team.join-eyebrow')} title={joinedTeam.name} />
            <Show when={!canFillSeat}>{roster}</Show>
            {listPresent(myRegistration).map((existing) => (
              <div key={existing.requestId} className="flex shrink-0 flex-col gap-3">
                <MonoNote>{t('team.already-registered')}</MonoNote>
                <ActionLink href={selectRegistrationPath(existing)}>
                  {t('team.see-my-registration')}
                </ActionLink>
              </div>
            ))}
            <Show when={canJoin && !canFillSeat}>
              <StubTicket
                testId="team-full"
                title={t('team.full.title')}
                stub={t('team.full.seats', {
                  count: joinedTeam.completeness.memberCount,
                  size: joinedTeam.completeness.size,
                })}
              />
            </Show>
            <Show when={canFillSeat}>
              <ShrinkingGap />
              {listPresent(settings.data?.registration).map((registrationSettings) =>
                listPresent(waiver.data?.waiver.version).map((waiverVersion) => (
                  <TeamJoinForm
                    key={`${teamCode}-${account?.id ?? ''}`}
                    teamCode={teamCode}
                    editionSlug={editionSlug}
                    profile={profile.data?.profile ?? null}
                    requiresLicenceOrPps={registrationSettings.requiresLicenceOrPps}
                    waiverVersion={waiverVersion}
                    roster={roster}
                  />
                )),
              )}
            </Show>
          </Fragment>
        );
      })}
    </Screen>
  );
}
