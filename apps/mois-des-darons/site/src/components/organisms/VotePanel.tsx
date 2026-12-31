/** @Feature tasks */

import type { Vote } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCastVote } from '../../lib/queries/tasks.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { TextField } from '../atoms/TextField';
import { OwnVote } from '../molecules/OwnVote';
import { composeTypedPoints, isAskingForVote, readVotePoints } from './vote-panel.core';

const LONGEST_VOTE = String(INPUT_BOUNDS.votePoints.maximum).length;

interface VotePanelProps {
  readonly taskId: string;
  readonly ownVote: Vote | null;
  readonly canVote: boolean;
}

// @FollowsBlueprint organism-mutation-panel
export function VotePanel({ taskId, ownVote, canVote }: VotePanelProps) {
  const { t } = useTranslation();
  const [isChanging, setIsChanging] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const castVote = useCastVote(taskId, () => {
    setIsChanging(false);
  });
  const form = useForm({
    defaultValues: { points: composeTypedPoints(ownVote) },
    onSubmit: ({ value }) => {
      const points = readVotePoints(value.points);
      setIsRefused(points === null);
      if (points === null) castVote.reset();
      else castVote.mutate({ kind: 'points', points });
    },
  });
  const typedPoints = useSelector(form.store, (state) => state.values.points);
  const isAsking = isAskingForVote({ ownVote, canVote, isChanging });

  if (!isAsking) {
    return ownVote === null ? null : (
      <OwnVote
        vote={ownVote}
        canChange={canVote}
        onChange={() => {
          setIsChanging(true);
        }}
      />
    );
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-(--form-gap)"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextField
        label={t('tasks.vote.points')}
        name="points"
        look="figure"
        inputMode="numeric"
        autoComplete="off"
        maxLength={LONGEST_VOTE}
        value={typedPoints}
        onValueChange={(typed) => {
          setIsRefused(false);
          if (castVote.isError) castVote.reset();
          form.setFieldValue('points', typed);
        }}
        error={isRefused ? t('tasks.vote.error') : undefined}
      />
      <FailureNote failure={castVote.error} />
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="quiet"
          disabled={castVote.isPending}
          onClick={() => {
            setIsRefused(false);
            castVote.mutate({ kind: 'refusal' });
          }}
        >
          <Icon name="close" strokeWidth={2.5} />
          {t('tasks.vote.refuse')}
        </Button>
        <Button type="submit" disabled={castVote.isPending}>
          <Icon name="done" strokeWidth={3} />
          {t('tasks.vote.submit')}
        </Button>
      </div>
    </form>
  );
}
