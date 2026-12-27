import type { DateValue } from '@internationalized/date';
import type { CSSProperties, ReactNode } from 'react';
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  I18nProvider,
  Label,
  Popover,
} from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { LABEL_CLASS } from '../atoms/Label';
import {
  CALENDAR_DAY_CLASS,
  CALENDAR_HEADING_CLASS,
  CALENDAR_NAVIGATION_CLASS,
  CALENDAR_POPOVER_CLASS_BY_DENSITY,
  CALENDAR_TRIGGER_CLASS,
  CALENDAR_WEEKDAY_CLASS,
  DATE_FIELD_FRAME_CLASS,
  DATE_INPUT_CLASS_BY_DENSITY,
  DATE_SEGMENT_CLASS,
  type DateFieldDensity,
} from './date-picker-styles';
import {
  readCalendarDate,
  readCalendarDateTime,
  writeCalendarDate,
  writeCalendarDateTime,
  selectPickerLocale,
} from './date-picker-value.utils';

export type DatePickerKind = 'date' | 'date-time';

const TWENTY_FOUR_HOUR_CLOCK = 24;
const POPOVER_OFFSET_PIXELS = 4;
const CALENDAR_ICON_SIZE = 18;

interface DatePickerFieldProps {
  readonly id: string;
  readonly label: string;
  readonly kind: DatePickerKind;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly onBlur?: () => void;
  readonly required?: boolean;
  readonly autoComplete?: string;
  readonly density?: DateFieldDensity;
  readonly style?: CSSProperties;
}

interface PickerShellProps {
  readonly density?: DateFieldDensity;
  readonly id: string;
  readonly label: string;
  readonly value: DateValue | null;
  readonly onChange: (value: DateValue | null) => void;
  readonly granularity: 'day' | 'minute';
  readonly onBlur?: () => void;
  readonly required: boolean;
  readonly autoComplete?: string;
  readonly style?: CSSProperties;
}

function CalendarPopover({ density }: { readonly density: DateFieldDensity }) {
  return (
    <Popover
      className={CALENDAR_POPOVER_CLASS_BY_DENSITY[density]}
      placement="bottom start"
      offset={POPOVER_OFFSET_PIXELS}
    >
      <Dialog className="outline-none">
        <Calendar className="flex flex-col gap-2">
          <header className="flex items-center gap-1">
            <Button slot="previous" className={CALENDAR_NAVIGATION_CLASS}>
              <Icon name="chevron-left" />
            </Button>
            <Heading className={CALENDAR_HEADING_CLASS} />
            <Button slot="next" className={CALENDAR_NAVIGATION_CLASS}>
              <Icon name="chevron-right" />
            </Button>
          </header>
          <CalendarGrid className="border-collapse" weekdayStyle="short">
            <CalendarGridHeader>
              {(weekday) => (
                <CalendarHeaderCell className={CALENDAR_WEEKDAY_CLASS}>
                  {weekday}
                </CalendarHeaderCell>
              )}
            </CalendarGridHeader>
            <CalendarGridBody>
              {(date) => <CalendarCell date={date} className={CALENDAR_DAY_CLASS} />}
            </CalendarGridBody>
          </CalendarGrid>
        </Calendar>
      </Dialog>
    </Popover>
  );
}

function PickerShell({
  id,
  label,
  value,
  onChange,
  granularity,
  onBlur,
  required,
  autoComplete,
  density = 'normal',
  style,
}: PickerShellProps) {
  return (
    <DatePicker<DateValue>
      id={id}
      className="flex flex-col gap-1.5 short:in-data-[labels=beside]:flex-row short:in-data-[labels=beside]:items-center short:in-data-[labels=beside]:gap-2 short:in-data-[labels=beside]:[&>:first-child]:w-24 short:in-data-[labels=beside]:[&>:first-child]:shrink-0 short:gap-0.5 short:in-data-[tight=true]:gap-0"
      style={style}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      granularity={granularity}
      hourCycle={TWENTY_FOUR_HOUR_CLOCK}
      shouldForceLeadingZeros
      isRequired={required}
      autoComplete={autoComplete}
    >
      <Label className={LABEL_CLASS}>{label}</Label>
      <Group className={DATE_FIELD_FRAME_CLASS}>
        <DateInput className={DATE_INPUT_CLASS_BY_DENSITY[density]}>
          {(segment) => <DateSegment segment={segment} className={DATE_SEGMENT_CLASS} />}
        </DateInput>
        <Button className={CALENDAR_TRIGGER_CLASS}>
          <Icon name="calendar" size={CALENDAR_ICON_SIZE} />
        </Button>
      </Group>
      <CalendarPopover density={density} />
    </DatePicker>
  );
}

type PickerByKind = Readonly<
  Record<DatePickerKind, (props: Omit<DatePickerFieldProps, 'kind'>) => ReactNode>
>;

const PICKER_BY_KIND: PickerByKind = {
  date: ({ value, onValueChange, required = false, ...rest }) => (
    <PickerShell
      {...rest}
      value={readCalendarDate(value)}
      onChange={(picked) => {
        onValueChange(writeCalendarDate(picked));
      }}
      granularity="day"
      required={required}
    />
  ),
  'date-time': ({ value, onValueChange, required = false, ...rest }) => (
    <PickerShell
      {...rest}
      value={readCalendarDateTime(value)}
      onChange={(picked) => {
        onValueChange(writeCalendarDateTime(picked));
      }}
      granularity="minute"
      required={required}
    />
  ),
};

// @FollowsBlueprint molecule-field
export function DatePickerField({ kind, ...props }: DatePickerFieldProps) {
  const { i18n } = useTranslation();
  return (
    <I18nProvider locale={selectPickerLocale(i18n.language)}>
      {PICKER_BY_KIND[kind](props)}
    </I18nProvider>
  );
}
