import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { PageShell } from '@site/components/atoms/PageShell';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { PlayerBadge } from '@site/components/molecules/account/PlayerBadge';
import { useMe } from '@site/lib/account/account.queries';
import {
  type AccountArrival,
  type AccountPanel,
  readResetToken,
  type SignInWay,
  selectAccountView,
} from './account-view.core';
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
  const [latestTried, setLatestTried] = useState<SignInWay>('quick');
  const resetToken = readResetToken(search);
  const player = playerRead.data ?? null;
  const view = selectAccountView({
    resetToken,
    readStatus: playerRead.status,
    isGuest: player?.isGuest ?? null,
    panel,
  });
  const nickname = player?.nickname ?? '';

  const choosePanel = (next: AccountPanel) => () => {
    setPanel(next);
    setLatestTried('quick');
  };
  const arriveAs = (next: AccountArrival) => () => {
    setArrival(next);
  };

  const describeWay = (way: SignInWay) => ({
    isLatestTried: latestTried === way,
    onTry: () => {
      setLatestTried(way);
    },
  });

  const quickSignIn = <QuickSignIn {...describeWay('quick')} onSignedIn={arriveAs('signed-in')} />;

  const VIEW_BODY = {
    loading: <p className="text-ink-soft text-sm">{t('loading')}</p>,
    unreachable: (
      <>
        <AccountNotice tone="refusal">{t('unreachable')}</AccountNotice>
        <TableButton
          tone="paper"
          size="bar"
          onPress={() => {
            void playerRead.refetch();
          }}
        >
          {t('retry')}
        </TableButton>
      </>
    ),
    'new-password': <NewPasswordForm token={resetToken ?? ''} onLeaveLink={onLeaveLink} />,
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
        {quickSignIn}
        <p className="text-ink-soft text-label flex h-[22px] items-center gap-2">
          <span aria-hidden="true" className="border-parchment-edge/30 flex-1 border-t" />
          {t('signIn.or')}
          <span aria-hidden="true" className="border-parchment-edge/30 flex-1 border-t" />
        </p>
        <PasswordSignInForm
          {...describeWay('form')}
          onForgot={choosePanel('forgot')}
          onSignUp={choosePanel('sign-up')}
          onSignedIn={arriveAs('signed-in')}
        />
      </>
    ),
    'sign-up': (
      <>
        {quickSignIn}
        <SignUpForm
          {...describeWay('form')}
          nickname={nickname}
          onSignedUp={arriveAs('signed-up')}
        />
        <TableButton tone="link" size="line" onPress={choosePanel('sign-in')}>
          {t('signIn.toSignIn')}
        </TableButton>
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

  return (
    <PageShell isScrollable canTighten>
      <ScreenHeader {...header} />
      {shownPlayer === null ? null : (
        <PlayerBadge
          nickname={shownPlayer.nickname}
          colour={shownPlayer.colour}
          isGuest={shownPlayer.isGuest}
        />
      )}
      <div className="flex flex-1 flex-col gap-[5px] short:gap-[3px] text-left">
        {VIEW_BODY[view]}
      </div>
    </PageShell>
  );
}
