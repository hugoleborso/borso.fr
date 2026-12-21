import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';

const paperButton = cva(
  'rounded-panel shadow-panel flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 border-[1.5px] px-3 disabled:opacity-60',
  {
    variants: {
      tone: {
        paper: 'bg-parchment border-parchment-edge text-ink',
        go: 'bg-yes border-yes-edge text-on-dark font-display',
      },
      width: { square: 'px-0', wide: 'flex-1' },
    },
  },
);

interface PaperButtonProps {
  readonly label: string;
  readonly onClick: () => void;
  readonly tone?: 'paper' | 'go';
  readonly width?: 'square' | 'wide';
  readonly isBusy?: boolean;
  readonly isDisabled?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-variant
export function PaperButton({
  label,
  onClick,
  tone = 'paper',
  width = 'square',
  isBusy = false,
  isDisabled = false,
  children,
}: PaperButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={isBusy}
      disabled={isBusy || isDisabled}
      className={paperButton({ tone, width })}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
