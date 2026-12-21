import { MINIMUM_PASSWORD_LENGTH } from '@domain/account.types';
import { Mail, UserRound } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { PasswordField } from '@site/components/molecules/account/PasswordField';
import { type EmailDelivery, useSignUp } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

interface SignUpFormProps {
  readonly nickname: string;
  readonly onSignedUp: (emailDelivery: EmailDelivery) => void;
}

// @FollowsBlueprint organism-form
export function SignUpForm({ nickname, onSignedUp }: SignUpFormProps) {
  const { t } = useTranslation('account');
  const signUp = useSignUp();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    signUp.mutate(
      {
        email: readTextField(form, 'email'),
        password: readTextField(form, 'password'),
        nickname: readTextField(form, 'nickname'),
      },
      {
        onSuccess: (answer) => {
          onSignedUp(answer.emailDelivery);
        },
      },
    );
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <AccountField
        label={t('signIn.nickname')}
        name="nickname"
        icon={UserRound}
        autoComplete="nickname"
        defaultValue={nickname}
      />
      <AccountField
        label={t('signIn.email')}
        name="email"
        icon={Mail}
        type="email"
        autoComplete="email"
      />
      <PasswordField
        autoComplete="new-password"
        minLength={MINIMUM_PASSWORD_LENGTH}
        hint={t('signUp.passwordHint')}
      />
      {signUp.error === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(signUp.error))}</AccountNotice>
      )}
      <AccountButton tone="primary" type="submit" isBusy={signUp.isPending}>
        {t('signUp.submit')}
      </AccountButton>
    </form>
  );
}
