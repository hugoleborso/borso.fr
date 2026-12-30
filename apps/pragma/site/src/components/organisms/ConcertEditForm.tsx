/** @Feature sessions */

import {
  CONCERT_CAPACITY_MAX,
  CONCERT_VENUE_MAX_LENGTH,
  FRIENDS_PER_MEMBER_MAX,
} from '@domain/input-limits.core';
import { limitTypedCount } from '../../lib/typed-count.utils';
import { useForm } from '@tanstack/react-form';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { Input } from '../atoms/Input';
import { MemberMark } from '../atoms/MemberMark';
import { RecordName } from '../atoms/RecordName';

export interface ConcertEditFormMember {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export interface ConcertEditFormPayload {
  readonly venue: string;
  readonly capacity: string;
  readonly friends: Record<string, number>;
}

interface ConcertEditFormProps {
  readonly members: readonly ConcertEditFormMember[];
  readonly initial: ConcertEditFormPayload;
  readonly onSubmit: (payload: ConcertEditFormPayload) => void;
  readonly onCancel: () => void;
}

const LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';

const concertFormSchema = z.object({
  venue: z.string().max(CONCERT_VENUE_MAX_LENGTH),
  capacity: z.string().regex(/^\d*$/u),
  friends: z.record(z.string(), z.number().int().min(0).max(FRIENDS_PER_MEMBER_MAX)),
});

// @FollowsBlueprint route-form
export function ConcertEditForm({
  members,
  initial,
  onSubmit,
  onCancel,
}: ConcertEditFormProps): JSX.Element {
  const { t } = useTranslation();
  const form = useForm({
    defaultValues: initial,
    validators: { onChange: concertFormSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(6.5rem,1fr)] gap-3">
        <div>
          <label className={LABEL_CLASS} htmlFor="session-venue">
            {t('sessions.venue')}
          </label>
          <form.Field name="venue">
            {(field) => (
              <Input
                id="session-venue"
                type="text"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                maxLength={CONCERT_VENUE_MAX_LENGTH}
              />
            )}
          </form.Field>
        </div>
        <div>
          <label className={LABEL_CLASS} htmlFor="session-capacity">
            {t('sessions.capacity')}
          </label>
          <form.Field name="capacity">
            {(field) => (
              <Input
                id="session-capacity"
                type="number"
                min={0}
                max={CONCERT_CAPACITY_MAX}
                value={field.state.value}
                onChange={(event) =>
                  field.handleChange(limitTypedCount(event.target.value, CONCERT_CAPACITY_MAX))
                }
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
        </div>
      </div>
      <form.Field name="friends">
        {(friendsField) => (
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className={composeClassName(LABEL_CLASS, 'mb-2 p-0')}>
              {t('sessions.friendsCountPerMember')} ·{' '}
              {Object.values(friendsField.state.value).reduce(
                (accumulator, current) => accumulator + current,
                0,
              )}
            </legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:gap-x-4">
              {members.map((member) => (
                <div key={member.id} className="flex items-center gap-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-meta font-medium text-ink">
                    <MemberMark color={member.color} shape="dot" />
                    <RecordName name={member.firstName} className="leading-tight" />
                  </span>
                  <div className="w-18 shrink-0 sm:w-20">
                    <Input
                      type="number"
                      min={0}
                      max={FRIENDS_PER_MEMBER_MAX}
                      value={friendsField.state.value[member.id] ?? 0}
                      onChange={(event) => {
                        const clamped = Math.max(
                          0,
                          Math.min(FRIENDS_PER_MEMBER_MAX, Number(event.target.value)),
                        );
                        friendsField.handleChange({
                          ...friendsField.state.value,
                          [member.id]: clamped,
                        });
                      }}
                      onBlur={friendsField.handleBlur}
                      className="px-2 text-right font-mono sm:px-3"
                      aria-label={`${t('sessions.friendsCount')} — ${member.firstName}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        )}
      </form.Field>
      <BottomActions>
        <Button icon="close" type="button" variant="secondary" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
          {([canSubmit, isSubmitting]) => (
            <Button
              icon="check"
              type="submit"
              variant="primary"
              disabled={isSubmitDisabled(canSubmit, isSubmitting)}
            >
              {t('sessions.saveConcertDetails')}
            </Button>
          )}
        </form.Subscribe>
      </BottomActions>
    </form>
  );
}
