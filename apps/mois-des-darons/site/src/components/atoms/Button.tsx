import { clsx } from 'clsx';
import type { ComponentProps } from 'react';

const CLASS_BY_VARIANT = {
  primary: 'bg-brick text-paper hover:bg-brick-deep',
  strong: 'bg-ink text-paper hover:bg-ink-deep',
  quiet: 'bg-sunk text-ink hover:bg-line',
  bare: 'text-ink hover:text-brick',
} as const;

const CLASS_BY_SIZE = {
  lg: 'min-h-[calc(3.75rem-var(--window-shortage)*0.1)] gap-3 px-6 font-display text-2xl uppercase lg:min-h-16.5 lg:text-[1.6875rem]',
  md: 'min-h-12 gap-2.5 px-5 text-base font-bold lg:min-h-13 lg:text-[1.0625rem]',
  sm: 'min-h-12 px-3.5 text-base font-bold lg:px-5 lg:text-[1.0625rem]',
  icon: 'size-12',
} as const;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
  readonly variant?: keyof typeof CLASS_BY_VARIANT;
  readonly size?: keyof typeof CLASS_BY_SIZE;
}

// @FollowsBlueprint atom-lookup-variants
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center transition-[background-color,color,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60',
        CLASS_BY_SIZE[size],
        CLASS_BY_VARIANT[variant],
      )}
      {...rest}
    />
  );
}
