import { useForm } from '@borso/shared/form/form';
import { useTranslation } from 'react-i18next';
import {
  MAXIMUM_EMAIL_LENGTH,
  MAXIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH,
} from '@domain/account-limits.core';
import { listWhen } from '../../lib/optional.utils';
import { usePasswordReset } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { FormField } from '../molecules/FormField';
import { selectPasswordFact, selectPasswordResetErrorKey } from './password-reset.core';
import { type ReportFailure, sendAbout } from './send-about.utils';
import { dropRefusal } from './send-refusal.core';

interface PasswordResetFormProps {
  readonly idPrefix: string;
  readonly email: string;
  readonly runnerName?: string;
  readonly asksEmail: boolean;
  readonly onFailureChange: ReportFailure;
}

// @FollowsBlueprint organism-form
export function PasswordResetForm({
  idPrefix,
  email,
  runnerName,
  asksEmail,
  onFailureChange,
}: PasswordResetFormProps) {
  const { t } = useTranslation();
  const reset = usePasswordReset();
  const form = useForm({
    defaultValues: { email, temporaryPassword: '' },
    onSubmit: ({ value }) => {
      const typedEmail = value.email.trim();
      sendAbout(onFailureChange, {
        send: reset,
        variables: { email: typedEmail, temporaryPassword: value.temporaryPassword },
        about: { fact: selectPasswordFact(typedEmail), name: runnerName ?? typedEmail },
        selectReason: selectPasswordResetErrorKey,
      });
    },
  });

  return (
    <form
      className="flex flex-col gap-3 with-offer:short:gap-0"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Show when={asksEmail}>
        <form.Field name="email">
          {(field) => (
            <FormField
              maximumLength={MAXIMUM_EMAIL_LENGTH}
              id={`${idPrefix}-email`}
              label={t('admin.password-reset.email')}
              type="email"
              value={field.state.value}
              onValueChange={(value) => {
                reset.reset();
                const factBefore = selectPasswordFact(field.state.value);
                onFailureChange((shown) => dropRefusal(shown, factBefore));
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
            maximumLength={MAXIMUM_PASSWORD_LENGTH}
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
