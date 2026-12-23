/** @Feature auth */

import { PASSWORD_MIN_LENGTH } from '@domain/input-limits.core';
import { useForm } from '@tanstack/react-form';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { PasswordField } from '../molecules/PasswordField';

export interface PasswordChangeValues {
  readonly currentPassword: string;
  readonly newPassword: string;
}

export type PasswordChangeOutcome = 'answered' | 'cut';

export interface PasswordChangeFormProps {
  readonly message: string | null;
  readonly serverError: string | null;
  readonly onSubmit: (values: PasswordChangeValues) => Promise<PasswordChangeOutcome>;
}

// @FollowsBlueprint route-form
export function PasswordChangeForm(props: PasswordChangeFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { currentPassword: '', newPassword: '' },
    onSubmit: async ({ value }) => {
      const outcome = await props.onSubmit(value);
      const isAnswered = outcome === 'answered';
      if (isAnswered) form.reset();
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
      <label htmlFor="account-current" className="text-label uppercase text-ink-soft">
        {t('account.currentPassword')}
      </label>
      <form.Field name="currentPassword">
        {(field) => (
          <PasswordField
            id="account-current"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            autoComplete="current-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </form.Field>
      <label htmlFor="account-new" className="text-label uppercase text-ink-soft">
        {t('account.newPassword')}
      </label>
      <form.Field name="newPassword">
        {(field) => (
          <PasswordField
            id="account-new"
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
        {([canSubmit, isSubmitting]) => (
          <Button
            icon="check"
            type="submit"
            variant="secondary"
            disabled={!canSubmit || isSubmitting}
          >
            {t('account.changePassword')}
          </Button>
        )}
      </form.Subscribe>
      {props.message === null ? null : (
        <p className="text-meta text-ink" role="status">
          {props.message}
        </p>
      )}
      {props.serverError === null ? null : (
        <p className="text-danger text-meta" role="alert">
          {props.serverError}
        </p>
      )}
    </form>
  );
}
