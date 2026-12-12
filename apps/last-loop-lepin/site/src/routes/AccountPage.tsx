import { useTranslation } from 'react-i18next';
import { ThemeToggle } from '../components/molecules/ThemeToggle';
import { AccountMenu } from '../components/organisms/AccountMenu';
import { RegistrationSummary } from '../components/organisms/RegistrationSummary';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { Show } from '../components/atoms/Show';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyProfile, useMyRegistration } from '../lib/queries/registration.queries';

// @FollowsBlueprint route-list-page
export function AccountPage() {
  const { t, i18n } = useTranslation();
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(account).map((signedInAccount) => (
        <AccountMenu key={signedInAccount.id} account={signedInAccount} />
      ))}
      <Show when={registration.isSuccess && profile.isSuccess}>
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
      <section className="flex flex-col gap-3" aria-labelledby="account-preferences">
        <h2
          id="account-preferences"
          className="m-0 font-mono text-[12px] font-semibold uppercase tracking-[2px]"
        >
          {t('account.preferences')}
        </h2>
        <ThemeToggle />
      </section>
    </div>
  );
}
