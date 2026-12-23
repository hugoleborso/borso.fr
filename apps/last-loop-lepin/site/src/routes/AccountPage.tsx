import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { readPasswordResetToken } from '@domain/password-reset-link.core';
import { AccountMenu } from '../components/organisms/AccountMenu';
import { NewPasswordForm } from '../components/organisms/NewPasswordForm';
import { RegistrationSummary } from '../components/organisms/RegistrationSummary';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { Show } from '../components/atoms/Show';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { readSearch, readServerSearch, subscribeLocation } from '../lib/navigation';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyProfile, useMyRegistration } from '../lib/queries/registration.queries';

function AccountOverview() {
  const { i18n } = useTranslation();
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);

  return (
    <>
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(account).map((signedInAccount) => (
        <AccountMenu key={signedInAccount.id} account={signedInAccount} />
      ))}
      <Show when={isSignedIn && registration.isSuccess && profile.isSuccess}>
        <RegistrationSummary
          registration={registration.data?.registration ?? null}
          profile={profile.data?.profile ?? null}
          locale={i18n.language}
          editionYear={formatEditionYear(
            currentEdition.data?.edition?.startsAt ?? null,
            new Date(getCurrentTime()),
          )}
        />
      </Show>
    </>
  );
}

// @FollowsBlueprint route-list-page
export function AccountPage() {
  const search = useSyncExternalStore(subscribeLocation, readSearch, readServerSearch);
  const resetToken = readPasswordResetToken(search);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      {listPresent(resetToken).map((token) => (
        <NewPasswordForm key={token} token={token} />
      ))}
      <Show when={resetToken === null}>
        <AccountOverview />
      </Show>
    </div>
  );
}
