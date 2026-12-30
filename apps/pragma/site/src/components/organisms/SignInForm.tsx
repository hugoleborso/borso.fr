/** @Feature auth */

import { PASSWORD_MIN_LENGTH } from '@domain/input-limits.core';
import { useForm } from '@tanstack/react-form';
import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildSignInPayload,
  credentialsFormSchema,
  type CredentialsFormValues,
} from './sign-in-form.core';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { PasswordField } from '../molecules/PasswordField';

export interface SignInFormProps {
  readonly refusal: ReactNode;
  readonly onSubmit: (values: CredentialsFormValues) => Promise<void>;
}

// @FollowsBlueprint route-form
export function SignInForm({ refusal, onSubmit }: SignInFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { username: '', password: '' },
    validators: { onChange: credentialsFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(buildSignInPayload(value));
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-3"
    >
      <label
        htmlFor="login-username"
        className="text-label tracking-wider uppercase text-ink-soft font-medium"
      >
        {t('auth.usernameLabel')}
      </label>
      <form.Field name="username">
        {(field) => (
          <Input
            id="login-username"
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
        htmlFor="login-password"
        className="text-label tracking-wider uppercase text-ink-soft font-medium"
      >
        {t('auth.passwordLabel')}
      </label>
      <form.Field name="password">
        {(field) => (
          <PasswordField
            id="login-password"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
            autoComplete="current-password"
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
            {t('auth.submit')}
          </Button>
        )}
      </form.Subscribe>
      {refusal}
    </form>
  );
}
