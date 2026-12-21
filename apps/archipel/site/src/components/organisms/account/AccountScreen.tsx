import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { ParchmentPanel } from '@site/components/atoms/ParchmentPanel';
import { PlayerBadge } from '@site/components/molecules/account/PlayerBadge';
import { type EmailDelivery, useMe } from '@site/lib/account/account.queries';
import { type AccountPanel, readAccountLink, selectAccountView } from './account-view.core';
import { ConfirmEmailPanel } from './ConfirmEmailPanel';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { NewPasswordForm } from './NewPasswordForm';
import { PasswordSignInForm } from './PasswordSignInForm';
import { ProfilePanel } from './ProfilePanel';
import { QuickSignIn } from './QuickSignIn';
import { SignUpForm } from './SignUpForm';

interface AccountScreenProps {
  readonly search: string;
  readonly onBack: () => void;
  readonly onLeaveLink: () => void;
}

// @FollowsBlueprint organism-query-owning
export function AccountScreen({ search, onBack, onLeaveLink }: AccountScreenProps) {
  const { t } = useTranslation('account');
  const playerRead = useMe();
  const [panel, setPanel] = useState<AccountPanel>('sign-in');
  const [signUpDelivery, setSignUpDelivery] = useState<EmailDelivery | null>(null);
  const link = readAccountLink(search);
  const player = playerRead.data ?? null;
  const view = selectAccountView({
    link,
    readStatus: playerRead.status,
    isGuest: player?.isGuest ?? null,
    panel,
  });
  const token = link?.token ?? '';
  const nickname = player?.nickname ?? '';
  const isGuest = player?.isGuest === true;

  const choosePanel = (next: AccountPanel) => () => {
    setPanel(next);
  };

  const signInChoices = (
    <>
      <QuickSignIn />
      <p className="text-muted text-center text-sm">{t('signIn.or')}</p>
    </>
  );

  const VIEW_BODY = {
    loading: <p className="text-muted text-sm">{t('loading')}</p>,
    unreachable: (
      <>
        <AccountNotice tone="refusal">{t('unreachable')}</AccountNotice>
        <AccountButton
          tone="secondary"
          onClick={() => {
            void playerRead.refetch();
          }}
        >
          {t('retry')}
        </AccountButton>
      </>
    ),
    'confirm-email': <ConfirmEmailPanel token={token} onLeaveLink={onLeaveLink} />,
    'new-password': <NewPasswordForm token={token} onLeaveLink={onLeaveLink} />,
    profile:
      player === null ? null : <ProfilePanel player={player} signUpDelivery={signUpDelivery} />,
    'sign-in': (
      <>
        {signInChoices}
        <PasswordSignInForm onForgot={choosePanel('forgot')} />
        <AccountButton tone="quiet" onClick={choosePanel('sign-up')}>
          {t('signIn.toSignUp')}
        </AccountButton>
      </>
    ),
    'sign-up': (
      <>
        <h2 className="font-display text-xl">{t('signUp.title')}</h2>
        {signInChoices}
        <SignUpForm nickname={nickname} onSignedUp={setSignUpDelivery} />
        <AccountButton tone="quiet" onClick={choosePanel('sign-in')}>
          {t('signIn.toSignIn')}
        </AccountButton>
      </>
    ),
    forgot: <ForgotPasswordForm onBackToSignIn={choosePanel('sign-in')} />,
  } as const;

  return (
    <main className="bg-table text-ink flex min-h-dvh flex-col items-center p-4 sm:justify-center sm:p-8">
      <ParchmentPanel>
        <header className="flex items-center gap-2">
          <button
            type="button"
            className="-ml-2 flex size-11 items-center justify-center"
            aria-label={t('back')}
            onClick={onBack}
          >
            <ArrowLeft aria-hidden="true" className="size-6" />
          </button>
          <h1 className="font-display text-2xl">{t('title')}</h1>
        </header>
        {player === null ? null : (
          <PlayerBadge nickname={player.nickname} colour={player.colour} isGuest={player.isGuest} />
        )}
        {isGuest ? <p className="text-muted text-left text-sm">{t('guest.explanation')}</p> : null}
        <div className="flex flex-col gap-3 text-left">{VIEW_BODY[view]}</div>
      </ParchmentPanel>
    </main>
  );
}
