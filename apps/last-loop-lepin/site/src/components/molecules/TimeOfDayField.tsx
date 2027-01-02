import type { Time } from '@internationalized/date';
import { DateInput, DateSegment, I18nProvider, TimeField } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { DATE_SEGMENT_CLASS, TIME_INPUT_CLASS } from './date-picker-styles';
import { readTimeOfDay, selectPickerLocale, writeTimeOfDay } from './date-picker-value.utils';

const TWENTY_FOUR_HOUR_CLOCK = 24;

interface TimeOfDayFieldProps {
  readonly label: string;
  readonly value: string;
  readonly isDisabled?: boolean;
  readonly onValueChange: (value: string) => void;
}

// @FollowsBlueprint molecule-field
export function TimeOfDayField({
  label,
  value,
  isDisabled = false,
  onValueChange,
}: TimeOfDayFieldProps) {
  const { i18n } = useTranslation();
  return (
    <I18nProvider locale={selectPickerLocale(i18n.language)}>
      <TimeField<Time>
        aria-label={label}
        className="min-w-0 data-disabled:opacity-40"
        isDisabled={isDisabled}
        value={readTimeOfDay(value)}
        onChange={(picked) => {
          onValueChange(writeTimeOfDay(picked));
        }}
        hourCycle={TWENTY_FOUR_HOUR_CLOCK}
        shouldForceLeadingZeros
      >
        <DateInput className={TIME_INPUT_CLASS}>
          {(segment) => <DateSegment segment={segment} className={DATE_SEGMENT_CLASS} />}
        </DateInput>
      </TimeField>
    </I18nProvider>
  );
}
