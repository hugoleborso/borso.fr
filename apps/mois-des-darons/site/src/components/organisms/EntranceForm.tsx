/** @Feature account */

import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSignIn, useSignUp } from '../../lib/queries/account.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { TextField } from '../atoms/TextField';
import { PasswordField } from '../molecules/PasswordField';
import {
  EMPTY_ENTRANCE_VALUES,
  type EntranceMode,
  type EntranceErrorKey,
  isAttemptOf,
  readEntranceSubmission,
  selectEntranceErrorKeys,
  selectInvalidFields,
} from './entrance-form.core';

function focusField(form: HTMLFormElement, name: string): void {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLElement) field.focus();
}

const ENTRANCE_BOUNDS = {
  pseudo: INPUT_BOUNDS.pseudoLength,
  password: INPUT_BOUNDS.passwordLength,
};

interface EntranceFormProps {
  readonly onSignedUp: () => void;
}

// @FollowsBlueprint organism-form
export function EntranceForm({ onSignedUp }: EntranceFormProps) {
  const { t } = useTranslation();
  const signUp = useSignUp(onSignedUp);
  const signIn = useSignIn();
  const form = useForm({
    defaultValues: EMPTY_ENTRANCE_VALUES,
    onSubmit: ({ value }) => {
      const submission = readEntranceSubmission(value);
      if (submission === null) return;
      const { mode, pseudo, password } = submission;
      const isReturning = mode === 'sign-in';
      if (isReturning) {
        signIn.mutate({ pseudo, password });
        return;
      }
      signUp.mutate({ pseudo, password });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const [submittedMode, setSubmittedMode] = useState<EntranceMode | null>(null);
  const errorKeys = selectEntranceErrorKeys(values, submittedMode);
  const isSignUp = values.mode === 'sign-up';
  const isPending = signUp.isPending || signIn.isPending;
  const attempt = isSignUp ? signUp : signIn;
  const failure = isAttemptOf(attempt.variables, values) ? attempt.error : null;

  const sayError = (key: EntranceErrorKey | undefined) =>
    key === undefined ? undefined : t(key, ENTRANCE_BOUNDS);

  const changeMode = (mode: EntranceMode) => {
    signUp.reset();
    signIn.reset();
    form.setFieldValue('mode', mode);
  };

  return (
    <form
      noValidate
      className="flex flex-auto flex-col gap-[calc(var(--form-gap)-0.125rem)] lg:flex-none lg:gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmittedMode(values.mode);
        const [firstInvalidField] = selectInvalidFields(values);
        if (firstInvalidField !== undefined) focusField(event.currentTarget, firstInvalidField);
        void form.handleSubmit();
      }}
    >
      <SegmentedChoice
        legend={t('entrance.mode')}
        options={[
          { value: 'sign-up', label: t('entrance.sign-up') },
          { value: 'sign-in', label: t('entrance.sign-in') },
        ]}
        value={values.mode}
        onChange={changeMode}
      />
      <TextField
        label={t('entrance.pseudo')}
        name="pseudo"
        value={values.pseudo}
        onValueChange={(pseudo) => {
          form.setFieldValue('pseudo', pseudo);
        }}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={INPUT_BOUNDS.pseudoLength.maximum}
        error={sayError(errorKeys.pseudo)}
      />
      <PasswordField
        name="password"
        value={values.password}
        onValueChange={(password) => {
          form.setFieldValue('password', password);
        }}
        autoComplete={isSignUp ? 'new-password' : 'current-password'}
        error={sayError(errorKeys.password)}
      />
      <FailureNote failure={failure} />
      <span className="mt-auto grid lg:mt-3">
        <Button type="submit" size="lg" disabled={isPending}>
          {isSignUp ? t('entrance.submit-sign-up') : t('entrance.submit-sign-in')}
        </Button>
      </span>
    </form>
  );
}
