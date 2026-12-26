import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { CARD_FACE_CLASS, type CardColour } from './card-face.variants';

interface CardFaceProps {
  readonly colour: CardColour;
  readonly children: ReactNode;
  readonly isDimmed?: boolean;
  readonly isRaised?: boolean;
  readonly className?: string;
}

// @FollowsBlueprint atom-lookup-variants
export function CardFace({
  colour,
  children,
  isDimmed = false,
  isRaised = false,
  className = '',
}: CardFaceProps) {
  return (
    <span
      className={clsx(
        'rounded-card shadow-card relative flex items-center justify-center border-2 border-card-stock text-on-dark',
        CARD_FACE_CLASS[colour],
        { 'opacity-40 saturate-50': isDimmed },
        { '-translate-y-1.5 ring-2 ring-on-dark outline-2 outline-offset-2 outline-ink': isRaised },
        className,
      )}
    >
      {children}
    </span>
  );
}
