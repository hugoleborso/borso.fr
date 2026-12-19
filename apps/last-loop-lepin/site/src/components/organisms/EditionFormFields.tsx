import { MAXIMUM_INTERVAL_MINUTES, MINIMUM_INTERVAL_MINUTES } from '@domain/edition-limits.core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { DatePickerField } from '../molecules/DatePickerField';
import { FormField } from '../molecules/FormField';
import { type GpxErrorKey, GpxFileField } from '../molecules/GpxFileField';
import type { ScheduleErrorKey } from './edition-form.core';

const WIDE_FIELD_STYLE = { flex: 1 } as const;
const INTERVAL_FIELD_STYLE = { flex: '0 0 140px' } as const;

const MINIMUM_SLUG_LENGTH = 3;
const INTERVAL_STEP_MINUTES = 1;

export interface EditionFieldBinding {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onBlur: () => void;
}

interface EditionFormFieldsProps {
  readonly idPrefix: string;
  readonly slug: EditionFieldBinding;
  readonly displayName: EditionFieldBinding;
  readonly startsAt: EditionFieldBinding;
  readonly endsAt: EditionFieldBinding;
  readonly intervalMinutes: EditionFieldBinding;
  readonly scheduleErrorKey: ScheduleErrorKey | null;
  readonly isSlugLocked: boolean;
  readonly gpxLabel: string;
  readonly gpxFile: File | null;
  readonly onGpxFileChange: (file: File | null) => void;
  readonly isGpxRequired: boolean;
  readonly gpxErrorKey: GpxErrorKey | null;
  readonly gpxNote?: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function EditionFormFields({
  idPrefix,
  slug,
  displayName,
  startsAt,
  endsAt,
  intervalMinutes,
  scheduleErrorKey,
  isSlugLocked,
  gpxLabel,
  gpxFile,
  onGpxFileChange,
  isGpxRequired,
  gpxErrorKey,
  gpxNote,
}: EditionFormFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <FormField
        id={`${idPrefix}-slug`}
        label={t('admin.setup.slug')}
        value={slug.value}
        onValueChange={slug.onValueChange}
        onBlur={slug.onBlur}
        required
        minimumLength={MINIMUM_SLUG_LENGTH}
        readOnly={isSlugLocked}
        disabled={isSlugLocked}
      />
      <FormField
        id={`${idPrefix}-name`}
        label={t('admin.setup.name')}
        value={displayName.value}
        onValueChange={displayName.onValueChange}
        onBlur={displayName.onBlur}
        required
      />
      <div className="flex flex-wrap items-center gap-3">
        <DatePickerField
          id={`${idPrefix}-start`}
          label={t('admin.setup.starts-at')}
          kind="date-time"
          value={startsAt.value}
          onValueChange={startsAt.onValueChange}
          onBlur={startsAt.onBlur}
          required
          style={WIDE_FIELD_STYLE}
        />
        <DatePickerField
          id={`${idPrefix}-end`}
          label={t('admin.setup.ends-at')}
          kind="date-time"
          value={endsAt.value}
          onValueChange={endsAt.onValueChange}
          onBlur={endsAt.onBlur}
          required
          style={WIDE_FIELD_STYLE}
        />
        <FormField
          id={`${idPrefix}-interval`}
          label={t('admin.setup.interval')}
          type="number"
          value={intervalMinutes.value}
          onValueChange={intervalMinutes.onValueChange}
          onBlur={intervalMinutes.onBlur}
          required
          minimum={MINIMUM_INTERVAL_MINUTES}
          maximum={MAXIMUM_INTERVAL_MINUTES}
          step={INTERVAL_STEP_MINUTES}
          style={INTERVAL_FIELD_STYLE}
        />
      </div>
      <Show when={scheduleErrorKey !== null}>
        <ErrorText>{t(scheduleErrorKey ?? 'admin.setup.ends-before-start')}</ErrorText>
      </Show>
      {gpxNote}
      <GpxFileField
        id={`${idPrefix}-gpx`}
        label={gpxLabel}
        file={gpxFile}
        onFileChange={onGpxFileChange}
        required={isGpxRequired}
        errorKey={gpxErrorKey}
      />
    </>
  );
}
