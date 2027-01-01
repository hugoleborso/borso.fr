import { KeyRound, Mail, Send } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { usePasswordResetRequest } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

// @FollowsBlueprint organism-form
export function ForgotPasswordForm() {
  const { t } = useTranslation('account');
  const request = usePasswordResetRequest();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    request.mutate({ email: readTextField(new FormData(event.currentTarget), 'email') });
  }

  return (
    <form className="flex flex-col gap-[5px]" onSubmit={submit}>
      <div className="flex h-24 items-center justify-center">
        <KeyRound aria-hidden="true" className="text-ink-soft size-16" strokeWidth={1.75} />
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
      <TableButton tone="primary" size="action" type="submit" isBusy={request.isPending}>
        <Send aria-hidden="true" className="size-5.5" strokeWidth={2.5} />
        {t('forgot.submit')}
      </TableButton>
      {request.isSuccess ? <AccountNotice tone="sent">{t('forgot.sent')}</AccountNotice> : null}
    </form>
  );
}
