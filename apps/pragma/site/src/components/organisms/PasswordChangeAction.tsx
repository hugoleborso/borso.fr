/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api.client';
import { useChangePassword } from '../../lib/queries/me.queries';
import { selectLoginErrorMessageKey } from '../../routes/login.core';
import { Button } from '../atoms/Button';
import { Sheet } from '../molecules/Sheet';
import { PasswordChangeForm } from './PasswordChangeForm';

// @FollowsBlueprint organism-query-owning
export function PasswordChangeAction(): JSX.Element {
  const { t } = useTranslation();
  const changePassword = useChangePassword();
  const [isOpen, setIsOpen] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const open = (): void => {
    setPasswordMessage(null);
    setPasswordError(null);
    setIsOpen(true);
  };
  return (
    <>
      <Button icon="edit" variant="secondary" className="self-start" onClick={open}>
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
            serverError={passwordError}
            onSubmit={async (values) => {
              setPasswordError(null);
              setPasswordMessage(null);
              try {
                await changePassword.mutateAsync(values);
                setPasswordMessage(t('account.passwordChanged'));
              } catch (error) {
                const status = error instanceof ApiError ? error.status : null;
                setPasswordError(t(selectLoginErrorMessageKey(status)));
              }
            }}
          />
        </Sheet>
      ) : null}
    </>
  );
}
