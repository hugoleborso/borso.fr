import clsx from 'clsx';
import { useForm } from '@tanstack/react-form';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAXIMUM_DISPLAY_NAME_LENGTH,
  MAXIMUM_EMAIL_LENGTH,
  MAXIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH,
} from '@domain/account-limits.core';
import { listPresent } from '../../lib/optional.utils';
import { usePasswordSignIn, usePasswordSignUp } from '../../lib/queries/auth';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { TextButton } from '../atoms/TextButton';
import { FormField } from '../molecules/FormField';
import {
  buildPasswordSignInPayload,
  buildPasswordSignUpPayload,
  describePasswordFormStep,
  isNewPasswordAsked,
  PASSWORD_FORM_MODES,
  type PasswordFormMode,
  type PasswordFormStep,
  type PasswordFormValues,
  selectPasswordFormStep,
} from './password-form.core';
import { SIGN_IN_ERROR_VALUES, selectSignInErrorKey } from './sign-in-errors.core';

const EMAIL_ID = 'password-sign-in-email';
const PASSWORD_ID = 'password-sign-in-password';
const DISPLAY_NAME_ID = 'password-sign-in-name';
const NEW_PASSWORD_ID = 'password-sign-in-new-password';

const CREDENTIALS_CLASS =
  'contents short:in-data-under-back:grid short:in-data-under-back:items-end short:in-data-under-back:gap-2 short:in-data-under-back:*:aria-hidden:hidden';

const CREDENTIALS_CLASS_BY_STEP: Readonly<Record<PasswordFormStep, string>> = {
  'sign-in':
    'short:in-data-under-back:grid-cols-[3fr_2fr] short:in-data-under-back:*:last:col-span-2',
  'sign-up': 'short:in-data-under-back:grid-cols-[3fr_2fr]',
  'new-password':
    'short:grid short:gap-2 short:*:aria-hidden:hidden short:items-end short:grid-cols-2 short:*:first:col-span-2',
};

const MODE_LABEL_KEYS = {
  'sign-in': 'account.password.sign-in',
  'sign-up': 'account.password.sign-up',
} as const satisfies Readonly<Record<PasswordFormMode, string>>;

interface PasswordSignInFormProps {
  readonly initialEmail: string;
  readonly onForgotten: (typedEmail: string) => void;
  readonly isLatestAction: boolean;
  readonly onAttempt: () => void;
  readonly onSignedIn?: () => void;
}

// @FollowsBlueprint organism-form
export function PasswordSignInForm({
  initialEmail,
  onForgotten,
  isLatestAction,
  onAttempt,
  onSignedIn,
}: PasswordSignInFormProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<PasswordFormMode>('sign-in');
  const signIn = usePasswordSignIn();
  const signUp = usePasswordSignUp();
  const mutationByMode = { 'sign-in': signIn, 'sign-up': signUp };
  const failure = mutationByMode[mode].error;
  const step = selectPasswordFormStep(mode, isNewPasswordAsked(signIn.error, signIn.variables));
  const view = describePasswordFormStep(step);
  const submitByMode = {
    'sign-in': (values: PasswordFormValues) => {
      signIn.mutate(buildPasswordSignInPayload(values, step), { onSuccess: onSignedIn });
    },
    'sign-up': (values: PasswordFormValues) => {
      signUp.mutate(buildPasswordSignUpPayload(values), { onSuccess: onSignedIn });
    },
  };
  const form = useForm({
    defaultValues: { email: initialEmail, password: '', displayName: '', newPassword: '' },
    onSubmit: ({ value }) => {
      onAttempt();
      submitByMode[mode](value);
    },
  });

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <SegmentedChoice
        label={t('account.password.mode')}
        options={PASSWORD_FORM_MODES.map((value) => ({
          value,
          label: t(MODE_LABEL_KEYS[value]),
        }))}
        selected={mode}
        onSelect={(chosen) => {
          signIn.reset();
          signUp.reset();
          setMode(chosen);
        }}
      />
      <Show when={view.asksDisplayName}>
        <ShrinkingGap />
        <form.Field name="displayName">
          {(field) => (
            <FormField
              maximumLength={MAXIMUM_DISPLAY_NAME_LENGTH}
              id={DISPLAY_NAME_ID}
              label={t('account.password.display-name')}
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              autoComplete="name"
              required
            />
          )}
        </form.Field>
      </Show>
      <ShrinkingGap />
      <div className={clsx(CREDENTIALS_CLASS, CREDENTIALS_CLASS_BY_STEP[step])}>
        <form.Field name="email">
          {(field) => (
            <FormField
              maximumLength={MAXIMUM_EMAIL_LENGTH}
              id={EMAIL_ID}
              label={t('account.password.email')}
              type="email"
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              autoComplete="email"
              required
            />
          )}
        </form.Field>
        <ShrinkingGap />
        <form.Field name="password">
          {(field) => (
            <FormField
              maximumLength={MAXIMUM_PASSWORD_LENGTH}
              id={PASSWORD_ID}
              label={t('account.password.password')}
              type="password"
              value={field.state.value}
              onValueChange={field.handleChange}
              onBlur={field.handleBlur}
              autoComplete={view.passwordAutoComplete}
              minimumLength={view.passwordMinimumLength}
              required
            />
          )}
        </form.Field>
        <Show when={view.offersForgottenPassword}>
          <ShrinkingGap />
          <TextButton
            onClick={() => {
              onForgotten(form.state.values.email);
            }}
          >
            {t('account.forgotten-password.link')}
          </TextButton>
        </Show>
        <Show when={view.asksNewPassword}>
          <ShrinkingGap />
          <form.Field name="newPassword">
            {(field) => (
              <FormField
                maximumLength={MAXIMUM_PASSWORD_LENGTH}
                id={NEW_PASSWORD_ID}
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
        </Show>
      </div>
      {listPresent(isLatestAction ? failure : null).map((error) => (
        <Fragment key="password-sign-in-error">
          <ShrinkingGap />
          <ErrorText>{t(selectSignInErrorKey(error), SIGN_IN_ERROR_VALUES)}</ErrorText>
        </Fragment>
      ))}
      <ShrinkingGap />
      <Button
        type="submit"
        variant="primary"
        disabled={signIn.isPending || signUp.isPending}
        testId="password-sign-in-submit"
      >
        {t(view.submitKey)}
      </Button>
    </form>
  );
}
