export const INPUT_CLASS =
  'w-full min-h-11 px-3 py-2.5 border-0 border-b-2 border-ink bg-card font-mono text-[13px] text-ink';

export const DATE_TIME_INPUT_CLASS = `${INPUT_CLASS} appearance-none rounded-none text-left tabular-nums scheme-light-dark focus:outline-2 focus:outline-offset-2 focus:outline-accent [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100`;

export const FILE_INPUT_CLASS = `${INPUT_CLASS} file:mr-3 file:-ml-1 file:px-2.5 file:py-1 file:border-2 file:border-ink file:bg-bg-elev file:text-[12px] file:font-medium file:text-ink file:cursor-pointer`;

export type InputKind =
  | 'text'
  | 'password'
  | 'number'
  | 'datetime-local'
  | 'date'
  | 'tel'
  | 'email'
  | 'url';

const INPUT_CLASS_BY_KIND: Readonly<Record<InputKind, string>> = {
  text: INPUT_CLASS,
  password: INPUT_CLASS,
  number: INPUT_CLASS,
  'datetime-local': DATE_TIME_INPUT_CLASS,
  date: DATE_TIME_INPUT_CLASS,
  tel: INPUT_CLASS,
  email: INPUT_CLASS,
  url: INPUT_CLASS,
};

interface InputProps {
  readonly id: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly type?: InputKind;
  readonly required?: boolean;
  readonly minimumLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly step?: number;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly autoComplete?: string;
  readonly onBlur?: () => void;
}

// @FollowsBlueprint atom-plain
export function Input({
  id,
  value,
  onValueChange,
  type = 'text',
  required = false,
  minimumLength,
  minimum,
  maximum,
  step,
  readOnly = false,
  disabled = false,
  autoComplete,
  onBlur,
}: InputProps) {
  return (
    <input
      id={id}
      className={INPUT_CLASS_BY_KIND[type]}
      type={type}
      value={value}
      onChange={(event) => {
        onValueChange(event.target.value);
      }}
      onBlur={onBlur}
      required={required}
      minLength={minimumLength}
      min={minimum}
      max={maximum}
      step={step}
      readOnly={readOnly}
      disabled={disabled}
      autoComplete={autoComplete}
    />
  );
}
