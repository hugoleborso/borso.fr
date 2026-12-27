/** @Feature auth */

import { MEMBER_EMAIL_MAX_LENGTH, MEMBER_PHONE_MAX_LENGTH } from '@domain/input-limits.core';
import { useForm } from '@tanstack/react-form';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';

const FIELD_LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';

export interface ContactDetailsValues {
  readonly phone: string;
  readonly email: string;
}

export interface ContactDetailsFormProps {
  readonly initial: ContactDetailsValues;
  readonly message: string | null;
  readonly onSubmit: (
    values: ContactDetailsValues,
    opened: ContactDetailsValues,
    onRefused: () => void,
  ) => Promise<void>;
}

// @FollowsBlueprint route-form
export function ContactDetailsForm(props: ContactDetailsFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: { ...props.initial, seen: props.initial },
    onSubmit: async ({ value: { seen, ...typed }, formApi }) => {
      formApi.setFieldValue('seen', typed);
      await props.onSubmit(typed, seen, () => formApi.setFieldValue('seen', seen));
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit().catch(() => undefined);
      }}
      className="flex flex-col gap-2 low-phone-with-strip:gap-1"
    >
      <label className={FIELD_LABEL_CLASS} htmlFor="account-phone">
        {t('account.phone')}
      </label>
      <form.Field name="phone">
        {(field) => (
          <Input
            id="account-phone"
            type="tel"
            autoComplete="tel"
            maxLength={MEMBER_PHONE_MAX_LENGTH}
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <label className={FIELD_LABEL_CLASS} htmlFor="account-email">
        {t('account.email')}
      </label>
      <form.Field name="email">
        {(field) => (
          <Input
            id="account-email"
            type="email"
            autoComplete="email"
            maxLength={MEMBER_EMAIL_MAX_LENGTH}
            value={field.state.value}
            onChange={(event) => field.handleChange(event.target.value)}
            onBlur={field.handleBlur}
          />
        )}
      </form.Field>
      <div className="flex items-center gap-3 mt-1">
        <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
          {([canSubmit, isSubmitting]) => (
            <Button
              icon="check"
              type="submit"
              variant="secondary"
              disabled={isSubmitDisabled(canSubmit, isSubmitting)}
            >
              {t('common.save')}
            </Button>
          )}
        </form.Subscribe>
        {props.message === null ? null : (
          <span className="text-meta text-ink-soft">{props.message}</span>
        )}
      </div>
    </form>
  );
}
