import { BAR_NAME_MAX_LENGTH, BAR_NOTES_MAX_LENGTH } from '@domain/bar-profile.core';
/** @Feature bars */

import { useForm } from '@tanstack/react-form';
import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { indexRows, keepIfStillThere } from '../../lib/found-row.utils';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import {
  AvailableSupportField,
  type BarOwnerOption,
  BarOwnerField,
  BarStatusField,
  ConcertMoodField,
} from '../molecules/BarQualificationFields';
import { LabelledTextInput } from '../molecules/LabelledTextInput';
import { SectionTabs } from '../molecules/SectionTabs';
import { BarPlaceSheet } from '../molecules/BarPlaceSheet';
import { Sheet } from '../molecules/Sheet';
import { WrappingEmailField } from '../molecules/WrappingEmailField';
import {
  BAR_FORM_PARTS,
  type BarFormInitial,
  type BarFormPart,
  type BarFormSubmitPayload,
  type BarFormValues,
  barFormValuesSchema,
  buildBarPayloadFromFormValues,
  selectBarFormTitleKind,
} from '../../routes/bars/bar-form.core';

export type { BarOwnerOption } from '../molecules/BarQualificationFields';

interface BarFormProps {
  readonly initial: BarFormInitial;
  readonly owners: readonly BarOwnerOption[] | undefined;
  readonly copyMessageLabel: string;
  readonly onCopyMessage: ((barName: string) => void) | null;
  readonly onSubmit: (id: string | null, payload: BarFormSubmitPayload) => void;
  readonly onCancel: () => void;
  readonly placeSearch?: ReactNode;
}

const FIELD_LABEL_CLASS = 'text-label tracking-wider uppercase text-ink-soft font-medium';
const NOTES_ROWS = 3;
const FIELD_CLASS = 'flex min-w-0 flex-col gap-1.5';
const PAIR_CLASS = 'grid grid-cols-2 gap-3';

/**
 * @Blueprint route-form
 * @BlueprintName Route Form
 * @BlueprintUsage Use for any form. One `useForm` call, fields as render props, and no field state in `useState`.
 * @BlueprintDescription Drives every field through `useForm` from `@tanstack/react-form`, validating on change with the Zod schema the core module also uses to type the values, so the fields and the payload cannot disagree. Each field is a `form.Field` render prop rather than a state variable, the submit button reads `canSubmit` and `isSubmitting` through `form.Subscribe` so only that button re-renders, and the values to payload translation is a pure function in `bar-form.core.ts`.
 */
export function BarForm({
  initial,
  owners,
  copyMessageLabel,
  onCopyMessage,
  onSubmit,
  onCancel,
  placeSearch = null,
}: BarFormProps): JSX.Element {
  const { t } = useTranslation();
  const [part, setPart] = useState<BarFormPart>('bar');
  const [isSearchingPlace, setIsSearchingPlace] = useState(placeSearch !== null);
  const defaultValues: BarFormValues = {
    name: initial.name,
    status: initial.status,
    notes: initial.notes,
    city: initial.city,
    capacity: initial.capacity,
    contactName: initial.contactName,
    contactEmail: initial.contactEmail,
    contactPhone: initial.contactPhone,
    ownerMemberId: initial.ownerMemberId,
    concertMood: initial.concertMood,
    availableSupport: [...initial.availableSupport],
  };
  const form = useForm({
    defaultValues,
    validators: { onChange: barFormValuesSchema },
    onSubmit: ({ value }) => {
      const bar = buildBarPayloadFromFormValues(value);
      const ownerMemberId = keepIfStillThere(indexRows(owners), bar.ownerMemberId);
      onSubmit(initial.id, { ...bar, ownerMemberId });
    },
    onSubmitInvalid: () => setPart('bar'),
  });
  const titleKind = selectBarFormTitleKind(initial);
  const title = { new: t('bars.newBar'), existing: initial.name }[titleKind];

  if (isSearchingPlace) {
    return (
      <BarPlaceSheet title={title} onTypeName={() => setIsSearchingPlace(false)} onClose={onCancel}>
        {placeSearch}
      </BarPlaceSheet>
    );
  }

  return (
    <Sheet
      title={title}
      label={title}
      isTitleARecordName={titleKind === 'existing'}
      onClose={onCancel}
      subheader={
        <SectionTabs
          label={title}
          layout="stacked"
          tabs={BAR_FORM_PARTS.map(({ value, labelKey, icon }) => ({
            value,
            label: t(labelKey),
            icon,
          }))}
          value={part}
          onChange={setPart}
        />
      }
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
      footer={
        <>
          {onCopyMessage === null ? null : (
            <form.Subscribe selector={(state) => state.values.name}>
              {(barName) => (
                <Button
                  icon="copy"
                  type="button"
                  variant="quiet"
                  onClick={() => onCopyMessage(barName)}
                >
                  {copyMessageLabel}
                </Button>
              )}
            </form.Subscribe>
          )}
          <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
            {([canSubmit, isSubmitting]) => (
              <Button
                icon="check"
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitDisabled(canSubmit, isSubmitting)}
              >
                {t('common.save')}
              </Button>
            )}
          </form.Subscribe>
        </>
      }
    >
      <div
        className="flex flex-col gap-3 low-phone:-mb-2 low-phone:gap-1"
        hidden={part !== 'bar'}
        onInvalidCapture={() => setPart('bar')}
      >
        <div className="grid grid-cols-[2fr_1fr] gap-3">
          <form.Field name="name">
            {(field) => (
              <LabelledTextInput
                id="bar-name"
                label={t('bars.name')}
                data-sheet-focus
                type="text"
                required
                maxLength={BAR_NAME_MAX_LENGTH}
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
          <form.Field name="capacity">
            {(field) => (
              <LabelledTextInput
                id="bar-capacity"
                label={t('bars.capacity')}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
        </div>
        <div className={PAIR_CLASS}>
          <form.Field name="status">
            {(field) => (
              <BarStatusField
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
          <form.Field name="ownerMemberId">
            {(field) => (
              <BarOwnerField
                owners={owners}
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
        </div>
        <div className={PAIR_CLASS}>
          <form.Field name="city">
            {(field) => (
              <LabelledTextInput
                id="bar-city"
                label={t('bars.city')}
                type="text"
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
          <form.Field name="concertMood">
            {(field) => (
              <ConcertMoodField
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
              />
            )}
          </form.Field>
        </div>
        <form.Field name="availableSupport">
          {(field) => (
            <AvailableSupportField
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
            />
          )}
        </form.Field>
      </div>
      <div
        className="flex flex-col gap-3"
        hidden={part !== 'contact'}
        onInvalidCapture={() => setPart('contact')}
      >
        <form.Field name="contactName">
          {(field) => (
            <LabelledTextInput
              id="bar-contact"
              label={t('bars.contactName')}
              type="text"
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
            />
          )}
        </form.Field>
        <form.Field name="contactPhone">
          {(field) => (
            <LabelledTextInput
              id="bar-phone"
              label={t('bars.contactPhone')}
              type="tel"
              inputMode="tel"
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
            />
          )}
        </form.Field>
        <form.Field name="contactEmail">
          {(field) => (
            <WrappingEmailField
              id="bar-email"
              label={t('bars.contactEmail')}
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
            />
          )}
        </form.Field>
      </div>
      <div hidden={part !== 'notes'}>
        <div className={FIELD_CLASS}>
          <label className={FIELD_LABEL_CLASS} htmlFor="bar-notes">
            {t('bars.notes')}
          </label>
          <form.Field name="notes">
            {(field) => (
              <AutoGrowTextarea
                id="bar-notes"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                rows={NOTES_ROWS}
                maxLength={BAR_NOTES_MAX_LENGTH}
                className="font-display italic"
              />
            )}
          </form.Field>
        </div>
      </div>
    </Sheet>
  );
}
