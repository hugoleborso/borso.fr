import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';

const paperButton = cva(
  'rounded-panel flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 px-3',
  {
    variants: {
      tone: {
        paper:
          'bg-parchment border-parchment-edge text-ink shadow-panel border-[1.5px] disabled:opacity-60',
        go: RAISED_BUTTON_CLASS_BY_TONE.go,
      },
      width: { square: 'px-0', wide: 'flex-1' },
    },
    compoundVariants: [{ tone: 'go', width: 'wide', class: 'min-h-14' }],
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
