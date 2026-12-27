import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_PHONE_LENGTH,
} from '@domain/registration-limits.core';
import { useTranslation } from 'react-i18next';
import { Show } from '../atoms/Show';
import { DatePickerField } from '../molecules/DatePickerField';
import { FormField } from '../molecules/FormField';
import type { RunnerProfileFormValues } from './shotgun-card.core';

type ProfileFieldName = keyof RunnerProfileFormValues;

interface RunnerProfileFieldsProps {
  readonly idPrefix: string;
  readonly values: RunnerProfileFormValues;
  readonly requiresLicenceOrPps: boolean;
  readonly onFieldChange: (name: ProfileFieldName, value: string) => void;
}

// @FollowsBlueprint organism-presentational
export function RunnerProfileFields({
  idPrefix,
  values,
  requiresLicenceOrPps,
  onFieldChange,
}: RunnerProfileFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 items-end gap-3 short:gap-1.5">
      <DatePickerField
        id={`${idPrefix}-birth-date`}
        label={t('profile.birth-date')}
        kind="date"
        required
        autoComplete="bday"
        value={values.birthDate}
        onValueChange={(value) => {
          onFieldChange('birthDate', value);
        }}
      />
      <FormField
        maximumLength={MAXIMUM_PHONE_LENGTH}
        id={`${idPrefix}-phone`}
        label={t('profile.phone')}
        type="tel"
        autoComplete="tel"
        value={values.phone}
        onValueChange={(value) => {
          onFieldChange('phone', value);
        }}
      />
      <FormField
        maximumLength={MAXIMUM_CONTACT_NAME_LENGTH}
        id={`${idPrefix}-emergency-name`}
        label={t('profile.emergency-name')}
        required
        value={values.emergencyContactName}
        onValueChange={(value) => {
          onFieldChange('emergencyContactName', value);
        }}
      />
      <FormField
        maximumLength={MAXIMUM_PHONE_LENGTH}
        id={`${idPrefix}-emergency-phone`}
        label={t('profile.emergency-phone')}
        type="tel"
        required
        value={values.emergencyContactPhone}
        onValueChange={(value) => {
          onFieldChange('emergencyContactPhone', value);
        }}
      />
      <Show when={requiresLicenceOrPps}>
        <FormField
          maximumLength={MAXIMUM_LICENCE_LENGTH}
          id={`${idPrefix}-licence`}
          label={t('profile.licence-or-pps')}
          required
          value={values.licenceOrPpsNumber}
          onValueChange={(value) => {
            onFieldChange('licenceOrPpsNumber', value);
          }}
        />
      </Show>
    </div>
  );
}
