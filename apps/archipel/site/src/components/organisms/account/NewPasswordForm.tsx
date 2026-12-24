import { MINIMUM_PASSWORD_LENGTH } from '@domain/account.types';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { PasswordField } from '@site/components/molecules/account/PasswordField';
import { usePasswordReset } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

interface NewPasswordFormProps {
  readonly token: string;
  readonly onLeaveLink: () => void;
}

// @FollowsBlueprint organism-form
export function NewPasswordForm({ token, onLeaveLink }: NewPasswordFormProps) {
  const { t } = useTranslation('account');
  const reset = usePasswordReset();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    reset.mutate({ token, password: readTextField(new FormData(event.currentTarget), 'password') });
  }

  if (reset.isSuccess) {
    return (
      <div className="flex flex-col gap-[5px]">
        <AccountNotice tone="success">{t('newPassword.done')}</AccountNotice>
        <TableButton tone="primary" size="action" onPress={onLeaveLink}>
          {t('newPassword.toSignIn')}
        </TableButton>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-[5px]" onSubmit={submit}>
      <h2 className="font-display text-xl font-semibold">{t('newPassword.title')}</h2>
      <PasswordField
        autoComplete="new-password"
        minLength={MINIMUM_PASSWORD_LENGTH}
        hint={t('signUp.passwordHint')}
      />
      {reset.error === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(reset.error))}</AccountNotice>
      )}
      <TableButton tone="primary" size="action" type="submit" isBusy={reset.isPending}>
        {t('newPassword.submit')}
      </TableButton>
    </form>
  );
}
