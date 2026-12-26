import { clsx } from 'clsx';
import type { ComponentProps } from 'react';

const CLASS_BY_LOOK = {
  field: 'h-11 min-w-0 border-ink bg-sunk px-3 text-base font-medium placeholder:text-ink-mute',
  number: 'h-11 min-w-18 border-ink bg-sunk px-0.5 text-base font-medium',
  heading:
    'h-12 min-w-0 border-butter-line bg-transparent font-display text-2xl text-ellipsis placeholder:text-ink-mute hover:border-ink focus-visible:border-ink lg:h-14 lg:text-4xl',
} as const;

interface TextBoxProps extends Pick<
  ComponentProps<'input'>,
  'inputMode' | 'maxLength' | 'placeholder' | 'onBlur'
> {
  readonly label: string;
  readonly value: string;
  readonly onType: (value: string) => void;
  readonly look?: keyof typeof CLASS_BY_LOOK;
}

// @FollowsBlueprint atom-lookup-variants
export function TextBox({ label, value, onType, look = 'field', ...rest }: TextBoxProps) {
  return (
    <input
      {...rest}
      type="text"
      autoComplete="off"
      aria-label={label}
      value={value}
      onChange={(event) => {
        onType(event.target.value);
      }}
      className={clsx('w-full flex-1 border-b-2', CLASS_BY_LOOK[look])}
    />
  );
}
