/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useChangePassword } from '../../lib/queries/me.queries';
import { selectSignInRefusalKey } from '../../routes/login.core';
import { Button } from '../atoms/Button';
import { FailureSentence } from '../molecules/FailureSentence';
import { Sheet } from '../molecules/Sheet';
import { PasswordChangeForm } from './PasswordChangeForm';

// @FollowsBlueprint organism-query-owning
export function PasswordChangeAction(): JSX.Element {
  const { t } = useTranslation();
  const changePassword = useChangePassword();
  const [isOpen, setIsOpen] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const refusalKey = selectSignInRefusalKey(changePassword.error);
  const open = (): void => {
    setPasswordMessage(null);
    changePassword.reset();
    setIsOpen(true);
  };
  return (
    <>
      <Button icon="edit" variant="secondary" needsNetwork className="self-start" onClick={open}>
        {t('account.changePassword')}
      </Button>
      {isOpen ? (
        <Sheet
          title={t('account.changePassword')}
          label={t('account.changePassword')}
          onClose={() => setIsOpen(false)}
        >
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
        </Sheet>
      ) : null}
    </>
  );
}
