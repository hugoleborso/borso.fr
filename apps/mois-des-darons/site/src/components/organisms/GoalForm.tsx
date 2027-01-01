/** @Feature account */

import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useChangeGoal } from '../../lib/queries/account.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { TextField } from '../atoms/TextField';
import { readGoalPoints } from './goal-form.core';

const LONGEST_GOAL = String(INPUT_BOUNDS.goalPoints.maximum).length;

interface GoalFormProps {
  readonly goalPoints: number | null;
  readonly isLockedAtOnce: boolean;
  readonly onSaved: () => void;
  readonly children?: ReactNode;
}

// @FollowsBlueprint organism-form
export function GoalForm({ goalPoints, isLockedAtOnce, onSaved, children }: GoalFormProps) {
  const { t } = useTranslation();
  const changeGoal = useChangeGoal();
  const [isRefused, setIsRefused] = useState(false);
  const form = useForm({
    defaultValues: { goal: goalPoints === null ? '' : String(goalPoints) },
    onSubmit: ({ value }) => {
      const picked = readGoalPoints(value.goal);
      setIsRefused(picked === null);
      if (picked !== null) changeGoal.mutate({ goalPoints: picked }, { onSuccess: onSaved });
    },
  });
  const goal = useSelector(form.store, (state) => state.values.goal);

  return (
    <form
      noValidate
      className="flex flex-auto flex-col gap-(--form-gap)"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextField
        label={t('goal.points')}
        name="goal"
        look="figure"
        inputMode="numeric"
        autoComplete="off"
        maxLength={LONGEST_GOAL}
        value={goal}
        onValueChange={(typed) => {
          setIsRefused(false);
          form.setFieldValue('goal', typed);
        }}
        hint={isLockedAtOnce ? t('goal.locked-now') : t('goal.locked-later')}
        error={isRefused ? t('goal.error') : undefined}
      />
      <FailureNote failure={changeGoal.error} />
      <span className="mt-auto grid gap-2 lg:mt-2">
        <Button type="submit" size="lg" disabled={changeGoal.isPending}>
          {t('goal.submit')}
        </Button>
        {children}
      </span>
    </form>
  );
}
