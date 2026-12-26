import { LogIn, Mail } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TableButton } from '@site/components/atoms/TableButton';
import { AccountField } from '@site/components/atoms/account/AccountField';
import { AccountNotice } from '@site/components/atoms/account/AccountNotice';
import { PasswordField } from '@site/components/molecules/account/PasswordField';
import { usePasswordSignIn } from '@site/lib/account/account.queries';
import { selectRefusalKey } from '@site/lib/account/account-refusal.core';
import { readTextField } from './account-view.core';

interface PasswordSignInFormProps {
  readonly isLatestTried: boolean;
  readonly onTry: () => void;
  readonly onForgot: () => void;
  readonly onSignUp: () => void;
  readonly onSignedIn: () => void;
}

// @FollowsBlueprint organism-form
export function PasswordSignInForm({
  isLatestTried,
  onTry,
  onForgot,
  onSignUp,
  onSignedIn,
}: PasswordSignInFormProps) {
  const { t } = useTranslation('account');
  const signIn = usePasswordSignIn();
  const refusal = isLatestTried ? signIn.error : null;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onTry();
    const form = new FormData(event.currentTarget);
    signIn.mutate(
      { email: readTextField(form, 'email'), password: readTextField(form, 'password') },
      { onSuccess: onSignedIn },
    );
  }

  return (
    <form className="flex flex-1 flex-col gap-[5px]" onSubmit={submit}>
      <AccountField
        label={t('signIn.email')}
        name="email"
        icon={Mail}
        type="email"
        autoComplete="username"
      />
      <PasswordField autoComplete="current-password" />
      <div className="flex justify-between gap-2 narrow:flex-wrap narrow:gap-y-0">
        <TableButton tone="link" size="text" onPress={onSignUp}>
          {t('signIn.toSignUp')}
        </TableButton>
        <TableButton tone="link" size="text" onPress={onForgot}>
          {t('signIn.forgot')}
        </TableButton>
      </div>
      <span className="flex-1" />
      {refusal === null ? null : (
        <AccountNotice tone="refusal">{t(selectRefusalKey(refusal))}</AccountNotice>
      )}
      <TableButton tone="primary" size="action" type="submit" isBusy={signIn.isPending}>
        <LogIn aria-hidden="true" className="size-[22px]" strokeWidth={2.5} />
        {t('signIn.submit')}
      </TableButton>
    </form>
  );
}
