/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangePassword } from '../../lib/queries/me.queries';
import { selectSignInRefusalKey } from '../../routes/login.core';
import { Card } from '../atoms/Card';
import { FailureSentence } from '../molecules/FailureSentence';
import { PasswordChangeForm } from './PasswordChangeForm';

// @FollowsBlueprint organism-query-owning
export function PasswordChangeCard(): JSX.Element {
  const { t } = useTranslation();
  const changePassword = useChangePassword();
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const refusalKey = selectSignInRefusalKey(changePassword.error);
  return (
    <Card className="p-4 sm:p-6">
      <h3 className="text-body text-ink m-0 mb-3">{t('account.changePassword')}</h3>
      <PasswordChangeForm
        message={passwordMessage}
        refusal={
          refusalKey === null ? null : (
            <FailureSentence error={changePassword.error}>{t(refusalKey)}</FailureSentence>
          )
        }
        onSubmit={async (values) => {
          setPasswordMessage(null);
          await changePassword.mutateAsync(values);
          setPasswordMessage(t('account.passwordChanged'));
        }}
      />
    </Card>
  );
}
