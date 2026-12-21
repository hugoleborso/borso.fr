import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';

const button = cva('flex w-full items-center justify-center gap-2 px-4 text-base', {
  variants: {
    tone: {
      primary: `${RAISED_BUTTON_CLASS_BY_TONE.go} rounded-panel min-h-14 text-lg`,
      secondary: `${RAISED_BUTTON_CLASS_BY_TONE.paper} rounded-panel min-h-13`,
      quiet: 'text-link min-h-11 underline underline-offset-2 disabled:opacity-60',
    },
  },
});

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
