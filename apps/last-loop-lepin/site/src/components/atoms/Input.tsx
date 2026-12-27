export const INPUT_CLASS =
  'w-full min-h-11 px-3 py-2.5 border-0 border-b-2 border-ink bg-card font-mono text-[13px] text-ink';

export type InputKind = 'text' | 'password' | 'number' | 'tel' | 'email' | 'url';

interface InputProps {
  readonly id: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly type?: InputKind;
  readonly required?: boolean;
  readonly minimumLength?: number;
  readonly maximumLength?: number;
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
  maximumLength,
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
      className={INPUT_CLASS}
      type={type}
      value={value}
      onChange={(event) => {
        onValueChange(event.target.value);
      }}
      onBlur={onBlur}
      required={required}
      minLength={minimumLength}
      maxLength={maximumLength}
      min={minimum}
      max={maximum}
      step={step}
      readOnly={readOnly}
      disabled={disabled}
      autoComplete={autoComplete}
    />
  );
}
