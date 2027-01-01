import { clsx } from 'clsx';
interface TextFieldProps {
  readonly value: string;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly maxLength?: number;
  readonly placeholder?: string;
  readonly pattern?: string;
  readonly isRequired?: boolean;
  readonly isCode?: boolean;
}

// @FollowsBlueprint atom-plain
export function TextField({
  value,
  label,
  onChange,
  maxLength,
  placeholder,
  pattern,
  isRequired = pattern !== undefined,
  isCode = false,
}: TextFieldProps) {
  return (
    <input
      value={value}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      pattern={pattern}
      required={isRequired}
      autoComplete="off"
      autoCapitalize={isCode ? 'characters' : 'words'}
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
      className={clsx(
        'field-well text-ink h-[50px] w-full px-[17px] text-base focus:outline-sea focus:outline-2',
        { 'font-display text-center tracking-[0.3em] uppercase': isCode },
      )}
    />
  );
}
