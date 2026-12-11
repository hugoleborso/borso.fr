import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { ActionLink } from '../components/molecules/ActionLink';
import { PageHeading } from '../components/atoms/PageHeading';
import {
  selectRegistrationPath,
  selectSeatStatusLabelKey,
} from '../components/organisms/registration-status.core';
import { selectShotgunPhase } from '../components/organisms/shotgun-card.core';
import { ShotgunCard } from '../components/organisms/ShotgunCard';
import { ShotgunForm } from '../components/organisms/ShotgunForm';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { listPresent, listWhen } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import {
  useCurrentWaiver,
  useMyProfile,
  useMyRegistration,
} from '../lib/queries/registration.queries';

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
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);
  const waiver = useCurrentWaiver();
  const publicSettings = settings.data?.registration ?? null;
  const myRegistration = registration.data?.registration ?? null;
  const formInputs = listWhen(
    registration.isSuccess && myRegistration === null && profile.isSuccess,
    {
      profile: profile.data?.profile ?? null,
      waiverVersion: waiver.data?.waiver.version ?? null,
    },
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
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(myRegistration).map((existing) => (
        <section key={existing.requestId} className="flex flex-col gap-3">
          <p className="m-0 text-[16px]">
            {t('shotgun.already-requested', {
              status: t(selectSeatStatusLabelKey(existing.status)),
            })}
          </p>
          <ActionLink href={selectRegistrationPath(existing)}>
            {t('shotgun.see-my-registration')}
          </ActionLink>
        </section>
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
            />
          )),
        ),
      )}
    </div>
  );
}
