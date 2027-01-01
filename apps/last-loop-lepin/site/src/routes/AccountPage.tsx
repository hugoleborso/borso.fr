import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { readPasswordResetToken } from '@domain/password-reset-link.core';
import { AccountMenu } from '../components/organisms/AccountMenu';
import { NewPasswordForm } from '../components/organisms/NewPasswordForm';
import { RegistrationSummary } from '../components/organisms/RegistrationSummary';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { TabPanel } from '../components/atoms/TabPanel';
import { TabStrip } from '../components/molecules/TabStrip';
import { getCurrentTime } from '../clock-store';
import { formatEditionYear } from '../lib/formatters.utils';
import { readSearch, readServerSearch, subscribeLocation } from '../lib/navigation';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useCurrentEdition } from '../lib/queries/editions';
import { useMyProfile, useMyRegistration } from '../lib/queries/registration.queries';
import { type AccountLayout, describeAccountPage } from './account-page.core';

type AccountTab = 'registration' | 'account';

const ACCOUNT_TABS: readonly AccountTab[] = ['registration', 'account'];

const TAB_LABEL_KEY = {
  registration: 'account.registration.tab',
  account: 'nav.account',
} as const satisfies Readonly<Record<AccountTab, string>>;

const ID_PREFIX = 'account';

function AccountOverview() {
  const { t, i18n } = useTranslation();
  const [selectedTab, setSelectedTab] = useState<AccountTab>('registration');
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;
  const isSignedIn = account !== null;
  const currentEdition = useCurrentEdition();
  const editionSlug = currentEdition.data?.edition?.slug ?? '';
  const registration = useMyRegistration(editionSlug, isSignedIn);
  const profile = useMyProfile(isSignedIn);

  const { layout, isSummaryShown } = describeAccountPage({
    account: signedIn,
    registration,
    profile,
  });
  const menu = listPresent(account).map((signedInAccount) => (
    <AccountMenu key={signedInAccount.id} account={signedInAccount} />
  ));
  const summary = (
    <Show when={isSummaryShown}>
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
  );

  const bodyByLayout: Readonly<Record<AccountLayout, ReactNode>> = {
    unread: null,
    'signed-out': <SignInPanel place="account" />,
    tabs: (
      <>
        <TabStrip
          idPrefix={ID_PREFIX}
          label={t('nav.account')}
          options={ACCOUNT_TABS.map((value) => ({ value, label: t(TAB_LABEL_KEY[value]) }))}
          selected={selectedTab}
          onSelect={setSelectedTab}
        />
        <TabPanel idPrefix={ID_PREFIX} value={selectedTab}>
          {{ registration: summary, account: menu }[selectedTab]}
        </TabPanel>
      </>
    ),
    stacked: (
      <>
        {menu}
        {summary}
      </>
    ),
  };

  return bodyByLayout[layout];
}

// @FollowsBlueprint route-list-page
export function AccountPage() {
  const search = useSyncExternalStore(subscribeLocation, readSearch, readServerSearch);
  const resetToken = readPasswordResetToken(search);

  return (
    <Screen>
      {listPresent(resetToken).map((token) => (
        <NewPasswordForm key={token} token={token} />
      ))}
      <Show when={resetToken === null}>
        <AccountOverview />
      </Show>
    </Screen>
  );
}
