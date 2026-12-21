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
        'bg-field rounded-panel border-parchment-edge font-display text-ink h-[50px] w-full border-[1.5px] px-3 text-base outline-none focus:border-gold',
        { 'text-center tracking-[0.3em] uppercase': isCode },
      )}
    />
  );
}
