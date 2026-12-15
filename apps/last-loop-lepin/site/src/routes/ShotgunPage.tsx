import { isRunnerProfileComplete } from '@domain/runner-profile.core';
import { Fragment, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import {
  isPlaceLive,
  selectRegistrationErrorKey,
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { RunnerProfileForm } from '../components/organisms/RunnerProfileForm';
import {
  isShotgunFormShown,
  selectClaimFooter,
  selectShotgunPhase,
} from '../components/organisms/shotgun-card.core';
import { ShotgunCard } from '../components/organisms/ShotgunCard';
import { ShotgunForm } from '../components/organisms/ShotgunForm';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { UnclaimedRequestPanel } from '../components/organisms/UnclaimedRequestPanel';
import { listPresent, listWhen } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useShotgunScheduleSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useCurrentWaiver,
  useMyProfile,
  useMyRegistration,
} from '../lib/queries/registration.queries';
import {
  useClaimShotgunRequests,
  useUnclaimedRequests,
} from '../lib/queries/unclaimed-request.queries';
import { isClaimable } from '../lib/unclaimed-request.utils';

// @FollowsBlueprint route-list-page
export function ShotgunPage() {
  const { t, i18n } = useTranslation();
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const editionSlug = edition?.slug ?? '';
  const settings = useShotgunScheduleSettings(editionSlug);
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const isSignedOut = signedIn.isSuccess && account === null;
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);
  const waiver = useCurrentWaiver();
  const unclaimed = useUnclaimedRequests(editionSlug);
  const claim = useClaimShotgunRequests();
  const publicSettings = settings.data?.registration ?? null;
  const myRegistration = registration.data?.registration ?? null;
  const myProfile = profile.data?.profile ?? null;
  const unclaimedRequests = unclaimed.data ?? [];
  const claimableRequests = unclaimedRequests.filter((stored) => isClaimable(stored, nowMs));
  const formInputs = listWhen(
    isShotgunFormShown({
      isSignedOut,
      hasReadSignedInState: registration.isSuccess && profile.isSuccess,
      registrationStatus: myRegistration?.status ?? null,
      hasLiveUnclaimedRequest: claimableRequests.length > 0,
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
          {listWhen(isPlaceLive(existing.status), existing).map((live) => (
            <Fragment key="live-place">
              {profileToComplete.map((incomplete) => (
                <RunnerProfileForm
                  key="runner-profile"
                  profile={incomplete}
                  requiresLicenceOrPps={publicSettings?.requiresLicenceOrPps ?? false}
                  nextPath={selectRegistrationPath(live)}
                />
              ))}
              <ActionLink href={selectRegistrationPath(live)}>
                {t('shotgun.see-my-registration')}
              </ActionLink>
            </Fragment>
          ))}
        </section>
      ))}
      <Show when={unclaimedRequests.length > 0}>
        <UnclaimedRequestPanel
          unclaimedRequests={unclaimedRequests}
          nowMs={nowMs}
          footer={selectClaimFooter(claimableRequests.length > 0, isSignedIn)}
          isClaiming={claim.isPending}
          onClaim={() => {
            claim.mutate({ editionSlug, unclaimedRequests: claimableRequests });
          }}
        />
      </Show>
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
      <Show when={isSignedOut && claimableRequests.length === 0}>
        <SignInPanel place="account" />
      </Show>
    </div>
  );
}
