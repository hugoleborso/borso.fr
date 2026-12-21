import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { PlayerBadge } from '@site/components/molecules/account/PlayerBadge';
import { useMe } from '@site/lib/account/account.queries';
import {
  type AccountArrival,
  type AccountPanel,
  readAccountLink,
  selectAccountView,
} from './account-view.core';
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
  const [arrival, setArrival] = useState<AccountArrival | null>(null);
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

  const choosePanel = (next: AccountPanel) => () => {
    setPanel(next);
  };
  const arriveAs = (next: AccountArrival) => () => {
    setArrival(next);
  };

  const signInChoices = (
    <>
      <QuickSignIn onSignedIn={arriveAs('signed-in')} />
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
      player === null ? null : (
        <ProfilePanel
          player={player}
          arrival={arrival}
          onSignedOut={() => {
            setArrival(null);
          }}
        />
      ),
    'sign-in': (
      <>
        {signInChoices}
        <PasswordSignInForm onForgot={choosePanel('forgot')} onSignedIn={arriveAs('signed-in')} />
        <AccountButton tone="quiet" onClick={choosePanel('sign-up')}>
          {t('signIn.toSignUp')}
        </AccountButton>
      </>
    ),
    'sign-up': (
      <>
        <h2 className="font-display text-xl">{t('signUp.title')}</h2>
        {signInChoices}
        <SignUpForm nickname={nickname} onSignedUp={arriveAs('signed-up')} />
        <AccountButton tone="quiet" onClick={choosePanel('sign-in')}>
          {t('signIn.toSignIn')}
        </AccountButton>
      </>
    ),
    forgot: <ForgotPasswordForm />,
  } as const;

  const isForgot = view === 'forgot';
  const header = isForgot
    ? {
        title: t('forgot.title'),
        backLabel: t('forgot.backToSignIn'),
        onBack: choosePanel('sign-in'),
      }
    : { title: t('title'), backLabel: t('back'), onBack };
  const shownPlayer = isForgot ? null : player;
  const isGuest = shownPlayer?.isGuest === true;

  return (
    <div className="flex flex-col gap-3 px-2 pb-4 sm:mx-auto sm:w-full sm:max-w-md">
      <ScreenHeader {...header} />
      {shownPlayer === null ? null : (
        <PlayerBadge
          nickname={shownPlayer.nickname}
          colour={shownPlayer.colour}
          isGuest={shownPlayer.isGuest}
        />
      )}
      {isGuest ? <p className="text-muted text-left text-sm">{t('guest.explanation')}</p> : null}
      <div className="flex flex-col gap-3 text-left">{VIEW_BODY[view]}</div>
    </div>
  );
}
