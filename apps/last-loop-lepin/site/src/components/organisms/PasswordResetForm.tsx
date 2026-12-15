import { useForm } from '@tanstack/react-form';
import { useTranslation } from 'react-i18next';
import { MINIMUM_PASSWORD_LENGTH } from '@domain/account-limits.core';
import { listPresent, listWhen } from '../../lib/optional.utils';
import { usePasswordReset } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { FormField } from '../molecules/FormField';
import { selectPasswordResetErrorKey } from './password-reset.core';

interface PasswordResetFormProps {
  readonly idPrefix: string;
  readonly email: string;
  readonly asksEmail: boolean;
}

// @FollowsBlueprint organism-form
export function PasswordResetForm({ idPrefix, email, asksEmail }: PasswordResetFormProps) {
  const { t } = useTranslation();
  const reset = usePasswordReset();
  const form = useForm({
    defaultValues: { email, temporaryPassword: '' },
    onSubmit: ({ value }) => {
      reset.mutate({ email: value.email.trim(), temporaryPassword: value.temporaryPassword });
    },
  });

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Show when={asksEmail}>
        <form.Field name="email">
          {(field) => (
            <FormField
              id={`${idPrefix}-email`}
              label={t('admin.password-reset.email')}
              type="email"
              value={field.state.value}
              onValueChange={(value) => {
                reset.reset();
                field.handleChange(value);
              }}
              onBlur={field.handleBlur}
              autoComplete="off"
              required
            />
          )}
        </form.Field>
      </Show>
      <form.Field name="temporaryPassword">
        {(field) => (
          <FormField
            id={`${idPrefix}-temporary-password`}
            label={t('admin.password-reset.temporary-password')}
            value={field.state.value}
            onValueChange={field.handleChange}
            onBlur={field.handleBlur}
            autoComplete="off"
            minimumLength={MINIMUM_PASSWORD_LENGTH}
            required
          />
        )}
      </form.Field>
      {listPresent(reset.error).map((error) => (
        <ErrorText key="password-reset-error">{t(selectPasswordResetErrorKey(error))}</ErrorText>
      ))}
      {listWhen(reset.isSuccess, reset.variables?.email ?? '').map((resetEmail) => (
        <MonoNote key="password-reset-done">
          {t('admin.password-reset.done', { email: resetEmail })}
        </MonoNote>
      ))}
      <Button type="submit" variant="primary" disabled={reset.isPending}>
        {t('admin.password-reset.submit')}
      </Button>
    </form>
  );
}
