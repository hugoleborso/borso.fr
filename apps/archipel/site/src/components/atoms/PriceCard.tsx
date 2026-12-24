import { clsx } from 'clsx';
import type { ReactNode } from 'react';

export type PriceInk = 'wood' | 'brick' | 'wheat' | 'wool' | 'ore';

interface PriceCardProps {
  readonly ink: PriceInk;
  readonly children: ReactNode;
}

const PRICE_INK_CLASS: Readonly<Record<PriceInk, string>> = {
  wood: 'text-price-wood',
  brick: 'text-price-brick',
  wheat: 'text-price-wheat',
  wool: 'text-price-wool',
  ore: 'text-price-ore',
};

// @FollowsBlueprint atom-lookup-variants
export function PriceCard({ ink, children }: PriceCardProps) {
  return (
    <span
      className={clsx(
        'price-card inline-flex items-center justify-center rounded-chip bg-white ring-1 ring-ink/25 ring-inset',
        PRICE_INK_CLASS[ink],
      )}
      data-price={ink}
    >
      {children}
    </span>
  );
}
