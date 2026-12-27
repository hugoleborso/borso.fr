import {
  MAXIMUM_EDITION_NAME_LENGTH,
  MAXIMUM_EDITION_SLUG_LENGTH,
  MAXIMUM_INTERVAL_MINUTES,
  MINIMUM_INTERVAL_MINUTES,
} from '@domain/edition-limits.core';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { DatePickerField } from '../molecules/DatePickerField';
import { FormField } from '../molecules/FormField';
import { type GpxErrorKey, GpxFileField } from '../molecules/GpxFileField';
import type { ScheduleErrorKey } from './edition-form.core';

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
  readonly scheduleErrorClassName?: string;
  readonly isSlugLocked: boolean;
  readonly gpxLabel: string;
  readonly gpxFile: File | null;
  readonly onGpxFileChange: (file: File | null) => void;
  readonly isGpxRequired: boolean;
  readonly gpxErrorKey: GpxErrorKey | null;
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
  scheduleErrorClassName,
  isSlugLocked,
  gpxLabel,
  gpxFile,
  onGpxFileChange,
  isGpxRequired,
  gpxErrorKey,
}: EditionFormFieldsProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-3 short:col-span-full short:gap-1 sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-slug`}
          label={t('admin.setup.slug')}
          value={slug.value}
          onValueChange={slug.onValueChange}
          onBlur={slug.onBlur}
          required
          minimumLength={MINIMUM_SLUG_LENGTH}
          maximumLength={MAXIMUM_EDITION_SLUG_LENGTH}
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
          maximumLength={MAXIMUM_EDITION_NAME_LENGTH}
        />
      </div>
      <div className="grid grid-cols-2 max-[374px]:grid-cols-1 items-end gap-3 short:col-span-full short:gap-1">
        <DatePickerField
          id={`${idPrefix}-start`}
          label={t('admin.setup.starts-at')}
          kind="date-time"
          density="compact"
          value={startsAt.value}
          onValueChange={startsAt.onValueChange}
          onBlur={startsAt.onBlur}
          required
        />
        <DatePickerField
          id={`${idPrefix}-end`}
          label={t('admin.setup.ends-at')}
          kind="date-time"
          density="compact"
          value={endsAt.value}
          onValueChange={endsAt.onValueChange}
          onBlur={endsAt.onBlur}
          required
        />
      </div>
      <Show when={scheduleErrorKey !== null}>
        <ErrorText className={clsx('short:col-span-full', scheduleErrorClassName)}>
          {t(scheduleErrorKey ?? 'admin.setup.ends-before-start')}
        </ErrorText>
      </Show>
      <div className="grid grid-cols-[104px_minmax(0,1fr)] items-start gap-3 short:grid-cols-[84px_minmax(0,1fr)] short:gap-1">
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
        />
        <GpxFileField
          id={`${idPrefix}-gpx`}
          label={gpxLabel}
          file={gpxFile}
          onFileChange={onGpxFileChange}
          required={isGpxRequired}
          errorKey={gpxErrorKey}
        />
      </div>
    </>
  );
}
