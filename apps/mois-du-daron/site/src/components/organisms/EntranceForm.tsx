/** @Feature account */

import type { CompetitionPhase } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm, useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSignIn, useSignUp } from '../../lib/queries/account.queries';
import { selectRefusalLabelKey } from '../../lib/refusal-label.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PaperPanel } from '../atoms/PaperPanel';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { TextField } from '../atoms/TextField';
import { PasswordField } from '../molecules/PasswordField';
import {
  EMPTY_ENTRANCE_VALUES,
  type EntranceMode,
  type EntranceErrorKey,
  readEntranceSubmission,
  selectEntranceErrorKeys,
  selectGoalHintKey,
  selectInvalidFields,
} from './entrance-form.core';

const GOAL_DIGITS = String(INPUT_BOUNDS.goalPoints.maximum).length;

interface EntranceFormProps {
  readonly phase: CompetitionPhase;
}

function focusField(form: HTMLFormElement, name: string): void {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLElement) field.focus();
}

// @FollowsBlueprint organism-form
export function EntranceForm({ phase }: EntranceFormProps) {
  const { t } = useTranslation();
  const signUp = useSignUp();
  const signIn = useSignIn();
  const form = useForm({
    defaultValues: EMPTY_ENTRANCE_VALUES,
    onSubmit: ({ value }) => {
      const submission = readEntranceSubmission(value);
      if (submission === null) return;
      const isReturning = submission.mode === 'sign-in';
      if (isReturning) {
        const { pseudo, password } = submission;
        signIn.mutate({ pseudo, password });
        return;
      }
      const { pseudo, password, goalPoints } = submission;
      signUp.mutate({ pseudo, password, goalPoints });
    },
  });
  const values = useSelector(form.store, (state) => state.values);
  const [submittedMode, setSubmittedMode] = useState<EntranceMode | null>(null);
  const errorKeys = selectEntranceErrorKeys(values, submittedMode);
  const isSignUp = values.mode === 'sign-up';
  const isPending = signUp.isPending || signIn.isPending;
  const failure = signUp.error ?? signIn.error;

  const sayError = (key: EntranceErrorKey | undefined) => (key === undefined ? undefined : t(key));

  const changeMode = (mode: EntranceMode) => {
    signUp.reset();
    signIn.reset();
    form.setFieldValue('mode', mode);
  };

  return (
    <PaperPanel>
      <form
        noValidate
        className="flex flex-col gap-4"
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
          hint={isSignUp ? t('entrance.password-hint') : undefined}
          error={sayError(errorKeys.password)}
        />
        {isSignUp ? (
          <TextField
            label={t('entrance.goal')}
            name="goalPoints"
            value={values.goalPoints}
            onValueChange={(goalPoints) => {
              form.setFieldValue('goalPoints', goalPoints);
            }}
            inputMode="numeric"
            autoComplete="off"
            maxLength={GOAL_DIGITS}
            hint={t(selectGoalHintKey(phase))}
            error={sayError(errorKeys.goalPoints)}
          />
        ) : null}
        {failure === null ? null : (
          <p role="alert" className="text-sm font-medium text-brick">
            {t(selectRefusalLabelKey(failure))}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          <Icon name={isSignUp ? 'join' : 'sign-in'} />
          {isSignUp ? t('entrance.submit-sign-up') : t('entrance.submit-sign-in')}
        </Button>
      </form>
    </PaperPanel>
  );
}
