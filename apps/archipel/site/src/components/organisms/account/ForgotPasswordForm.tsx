import { KeyRound, Mail } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountButton } from '@site/components/atoms/account/AccountButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { usePasswordResetRequest } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

interface ForgotPasswordFormProps {
  readonly onBackToSignIn: () => void;
}

// @FollowsBlueprint organism-form
export function ForgotPasswordForm({ onBackToSignIn }: ForgotPasswordFormProps) {
  const { t } = useTranslation('account');
  const request = usePasswordResetRequest();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    request.mutate(readTextField(new FormData(event.currentTarget), 'email'));
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <div className="flex items-center gap-2">
        <KeyRound aria-hidden="true" className="text-oak size-6" />
        <h2 className="font-display text-xl">{t('forgot.title')}</h2>
      </div>
      <AccountField
        label={t('signIn.email')}
        name="email"
        icon={Mail}
        type="email"
        autoComplete="email"
      />
      {request.error === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(request.error))}</AccountNotice>
      )}
      {request.isSuccess ? <AccountNotice tone="success">{t('forgot.sent')}</AccountNotice> : null}
      <AccountButton tone="primary" type="submit" isBusy={request.isPending}>
        {t('forgot.submit')}
      </AccountButton>
      <AccountButton tone="quiet" onClick={onBackToSignIn}>
        {t('forgot.backToSignIn')}
      </AccountButton>
    </form>
  );
}
