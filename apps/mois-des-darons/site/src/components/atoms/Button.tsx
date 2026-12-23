import { clsx } from 'clsx';
import type { ComponentProps } from 'react';

const CLASS_BY_VARIANT = {
  primary: 'bg-bottle text-on-bottle shadow-paper hover:bg-bottle-deep',
  quiet: 'border border-line-strong bg-paper text-ink hover:bg-trough',
  danger: 'bg-brick text-white shadow-paper hover:bg-brick-deep',
  bare: 'text-ink-soft hover:text-ink',
} as const;

const CLASS_BY_SIZE = {
  md: 'min-h-12 gap-2 rounded-lg px-5 text-base font-semibold',
  icon: 'size-11 rounded-full',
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
