import { useTranslation } from 'react-i18next';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { PageHeading } from '../components/atoms/PageHeading';
import { Show } from '../components/atoms/Show';
import { StubTicket } from '../components/atoms/StubTicket';
import { ActionLink } from '../components/molecules/ActionLink';
import {
  isTeamFull,
  selectRegistrationErrorKey,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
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
  const myRegistration = registration.data?.registration ?? null;
  const canJoin = registration.isSuccess && myRegistration === null && profile.isSuccess;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <PageHeading eyebrow={t('team.join-eyebrow')} title={t('team.join-sign-in')} />
        <SignInPanel place="account" />
      </Show>
      <Show when={team.isError}>
        <PageHeading eyebrow={t('team.join-eyebrow')} title={t('team.join-not-found')} />
        <ErrorText>{t(selectRegistrationErrorKey(team.error))}</ErrorText>
      </Show>
      {listPresent(team.data?.team).map((joinedTeam) => (
        <div key={joinedTeam.code} className="flex flex-col gap-[18px]">
          <PageHeading eyebrow={t('team.join-eyebrow')} title={joinedTeam.name} />
          <TeamRoster team={joinedTeam} bibLabel={null} origin={globalThis.location.origin} />
          {listPresent(myRegistration).map((existing) => (
            <div key={existing.requestId} className="flex flex-col gap-3">
              <MonoNote>{t('team.already-registered')}</MonoNote>
              <ActionLink href={selectRegistrationPath(existing)}>
                {t('team.see-my-registration')}
              </ActionLink>
            </div>
          ))}
          <Show when={canJoin && isTeamFull(joinedTeam.completeness)}>
            <StubTicket
              testId="team-full"
              title={t('team.full.title')}
              stub={t('team.full.seats', {
                count: joinedTeam.completeness.memberCount,
                size: joinedTeam.completeness.size,
              })}
            />
            <MonoNote>{t('team.full.note')}</MonoNote>
          </Show>
          <Show when={canJoin && !isTeamFull(joinedTeam.completeness)}>
            {listPresent(settings.data?.registration).map((registrationSettings) =>
              listPresent(waiver.data?.waiver.version).map((waiverVersion) => (
                <TeamJoinForm
                  key={`${teamCode}-${account?.id ?? ''}`}
                  teamCode={teamCode}
                  editionSlug={editionSlug}
                  profile={profile.data?.profile ?? null}
                  requiresLicenceOrPps={registrationSettings.requiresLicenceOrPps}
                  waiverVersion={waiverVersion}
                />
              )),
            )}
          </Show>
        </div>
      ))}
    </div>
  );
}
