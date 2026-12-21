import { clsx } from 'clsx';
interface TextFieldProps {
  readonly value: string;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly maxLength?: number;
  readonly placeholder?: string;
  readonly isCode?: boolean;
}

// @FollowsBlueprint atom-plain
export function TextField({
  value,
  label,
  onChange,
  maxLength,
  placeholder,
  isCode = false,
}: TextFieldProps) {
  return (
    <input
      value={value}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      autoComplete="off"
      autoCapitalize={isCode ? 'characters' : 'words'}
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
      className={clsx(
        'bg-parchment-light rounded-panel border-gold min-h-12 w-full border-2 px-3 text-lg outline-none focus:border-gold-deep',
        { 'text-center tracking-[0.3em] uppercase': isCode },
      )}
    />
  );
}
