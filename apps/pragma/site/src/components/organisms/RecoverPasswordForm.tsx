/** @Feature auth */

import { PASSWORD_MIN_LENGTH } from '@domain/input-limits.core';
import { useForm } from '@tanstack/react-form';
import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { PasswordField } from '../molecules/PasswordField';

export interface RecoverPasswordFormValues {
  readonly username: string;
  readonly sharedPassword: string;
  readonly newPassword: string;
}

export interface RecoverPasswordFormProps {
  readonly refusal: ReactNode;
  readonly onSubmit: (values: RecoverPasswordFormValues) => Promise<void>;
}

// @FollowsBlueprint route-form
export function RecoverPasswordForm({ refusal, onSubmit }: RecoverPasswordFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { username: '', sharedPassword: '', newPassword: '' },
    onSubmit: async ({ value }) => {
      await onSubmit({ ...value, username: value.username.trim().toLowerCase() });
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit().catch(() => undefined);
      }}
      className="flex flex-col gap-3"
    >
      <label
        htmlFor="recover-username"
        className="text-label tracking-wider uppercase text-ink-soft font-medium"
      >
        {t('auth.usernameLabel')}
      </label>
      <form.Field name="username">
        {(field) => (
          <Input
            id="recover-username"
            type="text"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
            autoComplete="username"
            required
          />
        )}
      </form.Field>
      <label
        htmlFor="recover-shared-password"
        className="text-label tracking-wider uppercase text-ink-soft font-medium"
      >
        {t('auth.sharedPasswordLabel')}
      </label>
      <form.Field name="sharedPassword">
        {(field) => (
          <PasswordField
            id="recover-shared-password"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
            autoComplete="off"
            required
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </form.Field>
      <label
        htmlFor="recover-new-password"
        className="text-label tracking-wider uppercase text-ink-soft font-medium"
      >
        {t('auth.newPasswordLabel')}
      </label>
      <form.Field name="newPassword">
        {(field) => (
          <PasswordField
            id="recover-new-password"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
        {([canSubmit, isSubmitting]) => (
          <Button
            icon="arrowR"
            type="submit"
            variant="primary"
            disabled={isSubmitDisabled(canSubmit, isSubmitting)}
            className="mt-2"
          >
            {t('auth.recoverSubmit')}
          </Button>
        )}
      </form.Subscribe>
      {refusal}
    </form>
  );
}
