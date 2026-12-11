import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import { WaiverConsent } from '../components/molecules/WaiverConsent';
import {
  type RegistrationErrorKey,
  selectRegistrationErrorKey,
  selectRegistrationPath,
} from '../components/organisms/registration-status.core';
import { RunnerProfileFields } from '../components/organisms/RunnerProfileFields';
import {
  buildProfileFormDefaults,
  buildProfilePayload,
  isProfileFormComplete,
} from '../components/organisms/shotgun-card.core';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { TeamRoster } from '../components/organisms/TeamRoster';
import { selectLabel } from '../lib/label.utils';
import { navigate } from '../lib/navigation';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useAcceptWaiver,
  useCurrentWaiver,
  useJoinTeam,
  useMyProfile,
  useMyRegistration,
  useReplaceProfile,
  useTeamByCode,
} from '../lib/queries/registration.queries';
import type { RunnerProfileDto } from '../lib/race.types';

const ID_PREFIX = 'team-join';
const TEAM_PATH = '/equipe';

interface TeamJoinFormProps {
  readonly teamCode: string;
  readonly editionSlug: string;
  readonly profile: RunnerProfileDto | null;
  readonly requiresLicenceOrPps: boolean;
  readonly waiverVersion: string;
}

function TeamJoinForm({
  teamCode,
  editionSlug,
  profile,
  requiresLicenceOrPps,
  waiverVersion,
}: TeamJoinFormProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<RegistrationErrorKey | null>(null);
  const [hasAcceptedWaiver, setHasAcceptedWaiver] = useState(false);
  const replaceProfile = useReplaceProfile();
  const joinTeam = useJoinTeam();
  const acceptWaiver = useAcceptWaiver();
  const form = useForm({
    defaultValues: buildProfileFormDefaults(profile),
    onSubmit: async ({ value }) => {
      setFailure(null);
      await replaceProfile
        .mutateAsync(buildProfilePayload(value))
        .then(async () => joinTeam.mutateAsync(teamCode))
        .then(async () =>
          acceptWaiver.mutateAsync({ editionSlug, textVersion: waiverVersion }).catch(() => null),
        )
        .then(() => {
          navigate(TEAM_PATH);
        })
        .catch((error: unknown) => {
          setFailure(selectRegistrationErrorKey(error));
        });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const isReady = hasAcceptedWaiver && isProfileFormComplete(values, requiresLicenceOrPps);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <RunnerProfileFields
        idPrefix={ID_PREFIX}
        values={values}
        requiresLicenceOrPps={requiresLicenceOrPps}
        onFieldChange={(name, value) => {
          form.setFieldValue(name, value);
        }}
      />
      <WaiverConsent
        id={`${ID_PREFIX}-waiver`}
        isChecked={hasAcceptedWaiver}
        onCheckedChange={setHasAcceptedWaiver}
      />
      {listPresent(failure).map((key) => (
        <ErrorText key={key}>{t(key)}</ErrorText>
      ))}
      <button
        type="submit"
        disabled={!isReady || isSubmitting}
        className="flex min-h-14 items-center justify-center border-2 border-ink bg-rust px-4 font-display text-[22px] font-black uppercase text-on-rust disabled:opacity-50"
      >
        {t(selectLabel(isSubmitting, 'team.joining', 'team.join'))}
      </button>
    </form>
  );
}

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
          <Show when={canJoin}>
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
