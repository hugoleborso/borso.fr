import type { ButtonHTMLAttributes } from 'react';
import clsx from 'clsx';

const ACTION = 'gap-2.5 rounded-action px-5 text-xl font-extrabold disabled:opacity-40';

const VARIANTS = {
  primary: `${ACTION} bg-brass text-ink shadow-plank`,
  secondary: `${ACTION} panel text-text`,
  surface: 'rounded-chip border border-outline bg-panel text-text',
  raised: 'rounded-chip border border-outline-strong bg-surface-2 text-text disabled:opacity-40',
  danger: 'rounded-chip border border-outline bg-surface-2 text-missed disabled:opacity-40',
  tile: 'rounded-tile panel text-text',
  outline: 'rounded-chip border border-accent bg-transparent text-accent disabled:opacity-40',
  dashed: 'rounded-full border-2 border-dashed border-outline-strong bg-transparent text-muted',
  made: 'rounded-chip bg-made text-ink',
  missed: 'rounded-chip bg-missed text-ink',
  quiet: 'rounded-chip bg-transparent text-text',
  toggle:
    'flex-col gap-1 rounded-action border border-outline bg-surface-2 text-xs font-bold text-muted aria-pressed:border-2 aria-pressed:border-accent aria-pressed:text-accent',
} as const;

const SIZES = {
  action: 'h-16',
  snugAction: 'h-16 short:h-13',
  step: 'h-11 w-14 text-lg font-extrabold',
  stepSquare: 'size-11 text-lg font-extrabold',
  icon: 'size-11',
  tile: 'size-12',
  large: 'size-13',
  snugLarge: 'size-13 short:size-11',
  larger: 'size-14',
  huge: 'size-16',
  labelled: 'h-16 w-21',
} as const;

type ButtonVariant = keyof typeof VARIANTS;

const DEFAULT_SIZES: Readonly<Record<ButtonVariant, keyof typeof SIZES>> = {
  primary: 'action',
  secondary: 'action',
  surface: 'icon',
  raised: 'larger',
  danger: 'larger',
  tile: 'tile',
  outline: 'large',
  dashed: 'huge',
  made: 'large',
  missed: 'large',
  quiet: 'icon',
  toggle: 'labelled',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant: ButtonVariant;
  readonly size?: keyof typeof SIZES;
}

// @FollowsBlueprint atom-variant-table
export function Button({
  variant,
  size = DEFAULT_SIZES[variant],
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'flex shrink-0 cursor-pointer items-center justify-center disabled:cursor-default',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    />
  );
}
