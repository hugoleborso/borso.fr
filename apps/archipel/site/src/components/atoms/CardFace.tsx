import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { CARD_FACE_CLASS, type CardColour, EMPTY_CARD_CLASS } from './card-face.variants';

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
        'rounded-card relative flex items-center justify-center',
        isDimmed ? EMPTY_CARD_CLASS : CARD_FACE_CLASS[colour],
        { '-translate-y-2 outline-3 outline-sun': isRaised },
        className,
      )}
    >
      {children}
    </span>
  );
}
