import { useForm } from '@tanstack/react-form';
import { useTranslation } from 'react-i18next';
import { MINIMUM_PASSWORD_LENGTH } from '@domain/account-limits.core';
import { replaceLocation } from '../../lib/navigation';
import { listPresent } from '../../lib/optional.utils';
import { useNewPassword } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { FormField } from '../molecules/FormField';
import { PATH_BY_TAB } from './app-tabs.core';
import {
  isResetLinkExpired,
  PASSWORD_RESET_ERROR_VALUES,
  selectForgottenPasswordErrorKey,
} from './sign-in-errors.core';

const PASSWORD_ID = 'new-password';

interface NewPasswordFormProps {
  readonly token: string;
}

function openSignInForm(): void {
  replaceLocation(PATH_BY_TAB.account);
}

// @FollowsBlueprint organism-form
export function NewPasswordForm({ token }: NewPasswordFormProps) {
  const { t } = useTranslation();
  const newPassword = useNewPassword();
  const isExpired = isResetLinkExpired(newPassword.error);
  const form = useForm({
    defaultValues: { password: '' },
    onSubmit: ({ value }) => {
      newPassword.mutate({ token, password: value.password });
    },
  });

  return (
    <section className="flex flex-col gap-[18px]">
      <h1 className="m-0 font-display text-[44px] font-black uppercase leading-[0.92] sm:text-[56px]">
        {t('account.forgotten-password.title')}
      </h1>
      {listPresent(newPassword.error).map((error) => (
        <ErrorText key="new-password-error">
          {t(selectForgottenPasswordErrorKey(error), PASSWORD_RESET_ERROR_VALUES)}
        </ErrorText>
      ))}
      <Show when={!newPassword.isSuccess && !isExpired}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="password">
            {(field) => (
              <FormField
                id={PASSWORD_ID}
                label={t('account.password.new-password')}
                type="password"
                value={field.state.value}
                onValueChange={field.handleChange}
                onBlur={field.handleBlur}
                autoComplete="new-password"
                minimumLength={MINIMUM_PASSWORD_LENGTH}
                required
              />
            )}
          </form.Field>
          <Button type="submit" variant="primary" disabled={newPassword.isPending}>
            {t('account.forgotten-password.save')}
          </Button>
        </form>
      </Show>
      <Show when={newPassword.isSuccess}>
        <p role="status" className="m-0 text-[14px]">
          {t('account.forgotten-password.done')}
        </p>
        <Button variant="primary" onClick={openSignInForm}>
          {t('account.password.submit-sign-in')}
        </Button>
      </Show>
      <Show when={isExpired}>
        <Button onClick={openSignInForm}>{t('account.forgotten-password.back')}</Button>
      </Show>
    </section>
  );
}
