import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

const button = cva(
  'rounded-card flex min-h-12 w-full items-center justify-center gap-2 px-4 text-base disabled:opacity-60',
  {
    variants: {
      tone: {
        primary: 'bg-sea text-parchment font-display',
        secondary: 'border-oak text-ink border bg-white/60',
        quiet: 'text-sea min-h-11 underline underline-offset-2',
      },
    },
  },
);

interface AccountButtonProps {
  readonly tone: 'primary' | 'secondary' | 'quiet';
  readonly type?: 'button' | 'submit';
  readonly isBusy?: boolean;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-variant
export function AccountButton({
  tone,
  type = 'button',
  isBusy = false,
  onClick,
  children,
}: AccountButtonProps) {
  return (
    <button
      type={type}
      className={button({ tone })}
      disabled={isBusy}
      aria-busy={isBusy}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
