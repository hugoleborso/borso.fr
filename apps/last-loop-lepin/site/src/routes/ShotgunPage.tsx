import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { Fragment, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Button } from '../components/atoms/Button';
import { ErrorText } from '../components/atoms/ErrorText';
import { Icon } from '../components/atoms/Icon';
import { MonoNote } from '../components/atoms/MonoNote';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { ShrinkingGap } from '../components/atoms/ShrinkingGap';
import { ActionLink } from '../components/molecules/ActionLink';
import {
  isPlaceLive,
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { RunnerProfileForm } from '../components/organisms/RunnerProfileForm';
import {
  OPENING_SHOTGUN_CHOICE,
  selectShotgunPhase,
} from '../components/organisms/shotgun-card.core';
import { ShotgunCard } from '../components/organisms/ShotgunCard';
import { ShotgunForm } from '../components/organisms/ShotgunForm';
import { SignInStep } from '../components/organisms/SignInStep';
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
import { describeShotgunPage, type ShotgunAction } from './shotgun-page.core';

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
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);
  const waiver = useCurrentWaiver();
  const unclaimed = useUnclaimedRequests(editionSlug);
  const claim = useClaimShotgunRequests();
  const [choice, setChoice] = useState(OPENING_SHOTGUN_CHOICE);
  const [hasAskedToSignIn, setHasAskedToSignIn] = useState(false);
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false);
  const [latestAction, setLatestAction] = useState<ShotgunAction>('claim');
  const publicSettings = settings.data?.registration ?? null;
  const myRegistration = registration.data?.registration ?? null;
  const myProfile = profile.data?.profile ?? null;
  // eslint-disable-next-line borso/no-default-on-unread-data -- a request kept on this phone is only drawn, no sentence says there is none
  const unclaimedRequests = unclaimed.data ?? [];
  const view = describeShotgunPage({
    nowMs,
    edition: currentEdition,
    account: signedIn,
    registration,
    profile,
    settings,
    unclaimedRequests,
    hasAskedToSignIn,
    hasOpenedProfile,
    latestAction,
    claimError: claim.error,
  });
  const { claimableRequests } = view;
  if (view.isProfileOpening) setHasOpenedProfile(true);

  const isClaiming = useIsSending(claim.sends, { editionSlug });
  const claimEveryRequest = () => {
    setLatestAction('claim');
    claim.mutate({ editionSlug, unclaimedRequests: claimableRequests });
  };
  const askToSignIn = () => {
    setHasAskedToSignIn(true);
  };

  return (
    <Screen>
      <Show when={view.signInOffer === 'form'}>
        <SignInStep
          onBack={() => {
            setHasAskedToSignIn(false);
          }}
          onSignedIn={claimableRequests.length > 0 ? claimEveryRequest : undefined}
        />
      </Show>
      <Show when={view.signInOffer !== 'form'}>
        <Show when={view.isTitleShown}>
          <h1 className="sr-only">{t('shotgun.title')}</h1>
        </Show>
        <Show when={view.isMissingEditionNoted}>
          <MonoNote>{t('shotgun.no-edition')}</MonoNote>
        </Show>
        {listPresent(myRegistration).map((existing) => (
          <section key={existing.requestId} className="contents">
            <p className="m-0 text-[16px] short:text-[13px] short:leading-tight">
              {t('shotgun.already-requested', {
                status: t(selectSeatStatusLabelKey(existing.status)),
              })}
            </p>
            {listWhen(isPlaceLive(existing.status), existing).map((live) => (
              <Fragment key="live-place">
                <ShrinkingGap />
                {listWhen(view.isProfileShown, myProfile).map((opened) => (
                  <RunnerProfileForm
                    key="runner-profile"
                    profile={opened}
                    requiresLicenceOrPps={publicSettings?.requiresLicenceOrPps ?? false}
                    nextPath={selectRegistrationPath(live)}
                    isLatestAction={latestAction === 'profile'}
                    onAttempt={() => {
                      setLatestAction('profile');
                    }}
                  />
                ))}
                <ShrinkingGap />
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
            footer={view.claimFooter}
            isClaiming={isClaiming}
            onClaim={claimEveryRequest}
            onSignIn={askToSignIn}
          />
        </Show>
        {listPresent(view.claimErrorKey).map((key) => (
          <ErrorText key="claim-error">{t(key)}</ErrorText>
        ))}
        {listPresent(publicSettings).map((registrationSettings) =>
          listWhen(view.isFormShown, waiver.data?.waiver.version ?? null).map((version) =>
            listPresent(version).map((waiverVersion) => (
              <ShotgunForm
                key={`${editionSlug}-${account?.id ?? ''}`}
                editionSlug={editionSlug}
                settings={registrationSettings}
                profile={myProfile}
                waiverVersion={waiverVersion}
                isOpen={selectShotgunPhase(registrationSettings.shotgunOpensAt, nowMs) === 'open'}
                isSignedIn={isSignedIn}
                choice={choice}
                onChoiceChange={setChoice}
                isLatestAction={latestAction === 'seat'}
                onAttempt={() => {
                  setLatestAction('seat');
                }}
                card={
                  <ShotgunCard
                    settings={registrationSettings}
                    nowMs={nowMs}
                    locale={i18n.language}
                    place="shotgun"
                    isLatestAction={latestAction === 'alert'}
                    onAttempt={() => {
                      setLatestAction('alert');
                    }}
                  />
                }
              />
            )),
          ),
        )}
        <Show when={view.signInOffer === 'button'}>
          <ShrinkingGap />
          <Button onClick={askToSignIn}>
            <Icon name="account" />
            {t('account.password.sign-in')}
          </Button>
        </Show>
      </Show>
    </Screen>
  );
}
