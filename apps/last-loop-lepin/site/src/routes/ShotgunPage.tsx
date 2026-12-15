import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import {
  isRunnerProfileComplete,
  selectRegistrationErrorKey,
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { RunnerProfileForm } from '../components/organisms/RunnerProfileForm';
import { isShotgunFormShown, selectShotgunPhase } from '../components/organisms/shotgun-card.core';
import { ShotgunCard } from '../components/organisms/ShotgunCard';
import { ShotgunForm } from '../components/organisms/ShotgunForm';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { UnclaimedRequestPanel } from '../components/organisms/UnclaimedRequestPanel';
import { listPresent, listWhen } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useClaimShotgunRequest,
  useCurrentWaiver,
  useMyProfile,
  useMyRegistration,
  useUnclaimedRequest,
} from '../lib/queries/registration.queries';
import { isClaimOpen } from '../lib/unclaimed-request.utils';

// @FollowsBlueprint route-list-page
export function ShotgunPage() {
  const { t, i18n } = useTranslation();
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const editionSlug = edition?.slug ?? '';
  const settings = usePublicRegistrationSettings(editionSlug);
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const isSignedOut = signedIn.isSuccess && account === null;
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);
  const waiver = useCurrentWaiver();
  const unclaimed = useUnclaimedRequest(editionSlug);
  const claim = useClaimShotgunRequest();
  const publicSettings = settings.data?.registration ?? null;
  const myRegistration = registration.data?.registration ?? null;
  const myProfile = profile.data?.profile ?? null;
  const liveUnclaimedRequest = listPresent(unclaimed.data).filter((stored) =>
    isClaimOpen(stored, nowMs),
  );
  const formInputs = listWhen(
    isShotgunFormShown({
      isSignedOut,
      hasReadSignedInState: registration.isSuccess && profile.isSuccess,
      hasRegistration: myRegistration !== null,
      hasLiveUnclaimedRequest: liveUnclaimedRequest.length > 0,
    }),
    { profile: myProfile, waiverVersion: waiver.data?.waiver.version ?? null },
  );
  const profileToComplete = listWhen(
    profile.isSuccess &&
      !isRunnerProfileComplete(myProfile, publicSettings?.requiresLicenceOrPps ?? false),
    myProfile,
  );

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <PageHeading
        eyebrow={edition?.displayName ?? t('shotgun.title')}
        title={t('shotgun.page-title')}
      />
      <Show when={currentEdition.isSuccess && edition === null}>
        <MonoNote>{t('shotgun.no-edition')}</MonoNote>
      </Show>
      {listPresent(publicSettings).map((registrationSettings) => (
        <ShotgunCard
          key="card"
          settings={registrationSettings}
          nowMs={nowMs}
          locale={i18n.language}
          hasAction={false}
        />
      ))}
      {listPresent(myRegistration).map((existing) => (
        <section key={existing.requestId} className="flex flex-col gap-3">
          <p className="m-0 text-[16px]">
            {t('shotgun.already-requested', {
              status: t(selectSeatStatusLabelKey(existing.status)),
            })}
          </p>
          {profileToComplete.map((incomplete) => (
            <RunnerProfileForm
              key="runner-profile"
              profile={incomplete}
              requiresLicenceOrPps={publicSettings?.requiresLicenceOrPps ?? false}
              nextPath={selectRegistrationPath(existing)}
            />
          ))}
          <ActionLink href={selectRegistrationPath(existing)}>
            {t('shotgun.see-my-registration')}
          </ActionLink>
        </section>
      ))}
      {liveUnclaimedRequest.map((unclaimedRequest) => (
        <UnclaimedRequestPanel
          key={unclaimedRequest.requestId}
          unclaimedRequest={unclaimedRequest}
          nowMs={nowMs}
          isSignedIn={isSignedIn}
          isClaiming={claim.isPending}
          onClaim={() => {
            claim.mutate(unclaimedRequest);
          }}
        />
      ))}
      {listPresent(claim.error).map((error) => (
        <ErrorText key="claim-error">{t(selectRegistrationErrorKey(error))}</ErrorText>
      ))}
      {listPresent(publicSettings).map((registrationSettings) =>
        formInputs.map((inputs) =>
          listPresent(inputs.waiverVersion).map((waiverVersion) => (
            <ShotgunForm
              key={`${editionSlug}-${account?.id ?? ''}`}
              editionSlug={editionSlug}
              settings={registrationSettings}
              profile={inputs.profile}
              waiverVersion={waiverVersion}
              isOpen={selectShotgunPhase(registrationSettings.shotgunOpensAt, nowMs) === 'open'}
              isSignedIn={isSignedIn}
            />
          )),
        ),
      )}
      <Show when={isSignedOut && liveUnclaimedRequest.length === 0}>
        <SignInPanel place="account" />
      </Show>
    </div>
  );
}
