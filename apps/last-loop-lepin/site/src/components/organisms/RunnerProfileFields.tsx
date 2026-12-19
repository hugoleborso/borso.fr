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
    <div className="flex flex-col gap-3">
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-emergency-name`}
          label={t('profile.emergency-name')}
          required
          value={values.emergencyContactName}
          onValueChange={(value) => {
            onFieldChange('emergencyContactName', value);
          }}
        />
        <FormField
          id={`${idPrefix}-emergency-phone`}
          label={t('profile.emergency-phone')}
          type="tel"
          required
          value={values.emergencyContactPhone}
          onValueChange={(value) => {
            onFieldChange('emergencyContactPhone', value);
          }}
        />
      </div>
      <FormField
        id={`${idPrefix}-phone`}
        label={t('profile.phone')}
        type="tel"
        autoComplete="tel"
        value={values.phone}
        onValueChange={(value) => {
          onFieldChange('phone', value);
        }}
      />
      <Show when={requiresLicenceOrPps}>
        <FormField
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
