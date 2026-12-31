/** @Feature successes */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { useForm } from '@borso/shared/form/form';
import { useSelector } from '@tanstack/react-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRefuseSuccess } from '../../lib/queries/successes.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { TextField } from '../atoms/TextField';
import { readRefusalReason } from './refuse-success-form.core';

const REASON_ROWS = 2;

interface RefuseSuccessFormProps {
  readonly successId: string;
  readonly onRefused: () => void;
}

// @FollowsBlueprint organism-form
export function RefuseSuccessForm({ successId, onRefused }: RefuseSuccessFormProps) {
  const { t } = useTranslation();
  const refuseSuccess = useRefuseSuccess();
  const isSending = useIsSending(refuseSuccess.sends, { successId });
  const [isReasonMissing, setIsReasonMissing] = useState(false);
  const form = useForm({
    defaultValues: { reason: '' },
    onSubmit: ({ value }) => {
      const reason = readRefusalReason(value.reason);
      setIsReasonMissing(reason === null);
      if (reason !== null) refuseSuccess.mutate({ successId, reason }, { onSuccess: onRefused });
    },
  });
  const reason = useSelector(form.store, (state) => state.values.reason);

  return (
    <form
      noValidate
      className="flex shrink-0 flex-col gap-(--form-gap)"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextField
        label={t('feed.reason')}
        name="reason"
        rows={REASON_ROWS}
        maxLength={INPUT_BOUNDS.refusalReasonLength.maximum}
        value={reason}
        onValueChange={(typed) => {
          setIsReasonMissing(false);
          form.setFieldValue('reason', typed);
        }}
        error={isReasonMissing ? t('feed.reason-missing') : undefined}
      />
      <FailureNote failure={refuseSuccess.error} />
      <Button type="submit" size="lg" disabled={isSending}>
        <Icon name="refuse" />
        {t('feed.refuse')}
      </Button>
    </form>
  );
}
