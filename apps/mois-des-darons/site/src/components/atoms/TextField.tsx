import { clsx } from 'clsx';
import { type ComponentProps, type ReactNode, useId } from 'react';

interface TextFieldProps extends Omit<
  ComponentProps<'input'>,
  'id' | 'className' | 'onChange' | 'value'
> {
  readonly label: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly trailing?: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TextField({
  label,
  value,
  onValueChange,
  hint,
  error,
  trailing,
  ...rest
}: TextFieldProps) {
  const inputId = useId();
  const noteId = useId();
  const isInvalid = error !== undefined;
  const note = error ?? hint;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </label>
      <span
        className={clsx(
          'flex min-h-12 items-center rounded-lg border bg-white pr-0.5 focus-within:outline-3 focus-within:outline-offset-1 focus-within:outline-mustard-deep',
          isInvalid ? 'border-brick' : 'border-line-strong',
        )}
      >
        <input
          id={inputId}
          value={value}
          onChange={(event) => {
            onValueChange(event.target.value);
          }}
          aria-invalid={isInvalid}
          aria-describedby={note === undefined ? undefined : noteId}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base text-ink outline-none"
          {...rest}
        />
        {trailing}
      </span>
      {note === undefined ? null : (
        <span
          id={noteId}
          className={clsx('text-xs', isInvalid ? 'font-medium text-brick' : 'text-ink-soft')}
        >
          {note}
        </span>
      )}
    </div>
  );
}
