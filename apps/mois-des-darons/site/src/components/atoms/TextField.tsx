import { clsx } from 'clsx';
import { type ComponentProps, type ReactNode, useId } from 'react';

const CLASS_BY_LOOK = {
  text: 'py-2.5 text-[1.0625rem]',
  figure:
    'py-1 text-center font-display text-[length:calc(3.75rem-var(--window-shortage)*0.15)] leading-tight text-brick',
} as const;

type SharedInputProps = Pick<
  ComponentProps<'input'>,
  | 'autoCapitalize'
  | 'autoComplete'
  | 'inputMode'
  | 'maxLength'
  | 'name'
  | 'placeholder'
  | 'spellCheck'
>;

interface TextFieldProps extends SharedInputProps {
  readonly label: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly type?: 'text' | 'password' | undefined;
  readonly rows?: number | undefined;
  readonly look?: keyof typeof CLASS_BY_LOOK;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly trailing?: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function TextField({
  label,
  value,
  onValueChange,
  type = 'text',
  rows,
  look = 'text',
  hint,
  error,
  trailing,
  ...rest
}: TextFieldProps) {
  const inputId = useId();
  const noteId = useId();
  const isInvalid = error !== undefined;
  const note = error ?? hint;
  const control = {
    ...rest,
    id: inputId,
    value,
    'aria-invalid': isInvalid,
    'aria-describedby': note === undefined ? undefined : noteId,
    className: clsx(
      'min-w-0 flex-1 resize-none bg-transparent px-3.5 outline-none placeholder:text-ink-mute',
      CLASS_BY_LOOK[look],
    ),
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-bold lg:text-[0.9375rem]">
        {label}
      </label>
      <span
        className={clsx(
          'flex min-h-12.5 items-center border-b-3 bg-sunk focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink lg:min-h-13.5',
          isInvalid ? 'border-brick' : 'border-ink',
        )}
      >
        {rows === undefined ? (
          <input
            {...control}
            type={type}
            onChange={(event) => {
              onValueChange(event.target.value);
            }}
          />
        ) : (
          <textarea
            {...control}
            rows={rows}
            onChange={(event) => {
              onValueChange(event.target.value);
            }}
          />
        )}
        {trailing}
      </span>
      {note === undefined ? null : (
        <span
          id={noteId}
          className={clsx('text-sm', isInvalid ? 'font-semibold text-brick' : 'text-ink-mute')}
        >
          {note}
        </span>
      )}
    </div>
  );
}
