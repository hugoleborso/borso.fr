import { LogIn, Mail } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { PasswordField } from '@site/components/molecules/account/PasswordField';
import { usePasswordSignIn } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

interface PasswordSignInFormProps {
  readonly onForgot: () => void;
  readonly onSignedIn: () => void;
}

// @FollowsBlueprint organism-form
export function PasswordSignInForm({ onForgot, onSignedIn }: PasswordSignInFormProps) {
  const { t } = useTranslation('account');
  const signIn = usePasswordSignIn();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    signIn.mutate(
      { email: readTextField(form, 'email'), password: readTextField(form, 'password') },
      { onSuccess: onSignedIn },
    );
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <AccountField
        label={t('signIn.email')}
        name="email"
        icon={Mail}
        type="email"
        autoComplete="username"
      />
      <PasswordField autoComplete="current-password" />
      <div className="flex justify-end">
        <button type="button" className="text-link min-h-11 text-sm underline" onClick={onForgot}>
          {t('signIn.forgot')}
        </button>
      </div>
      {signIn.error === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(signIn.error))}</AccountNotice>
      )}
      <AccountButton tone="primary" type="submit" isBusy={signIn.isPending}>
        <LogIn aria-hidden="true" className="size-5.5" strokeWidth={2.5} />
        {t('signIn.submit')}
      </AccountButton>
    </form>
  );
}
