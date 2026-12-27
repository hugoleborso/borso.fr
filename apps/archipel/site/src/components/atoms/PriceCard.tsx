import type { Resource } from '@domain/board/board.types';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { CARD_FACE_CLASS } from './card-face.variants';

interface PriceCardProps {
  readonly card: Resource;
  readonly isHeld: boolean;
  readonly children: ReactNode;
}

const MISSING_CARD_CLASS = 'border-[1.5px] border-dashed border-ink-soft text-ink-soft';

// @FollowsBlueprint atom-lookup-variants
export function PriceCard({ card, isHeld, children }: PriceCardProps) {
  return (
    <span
      className={clsx(
        'price-card rounded-card flex shrink-0 items-center justify-center',
        isHeld ? CARD_FACE_CLASS[card] : MISSING_CARD_CLASS,
      )}
      data-price={card}
      data-held={isHeld}
    >
      {children}
    </span>
  );
}
