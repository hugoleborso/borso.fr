import type { CSSProperties } from 'react';
import type { BurstKind } from '@/coach/celebration.core';
import { type BurstPiece, type BurstTint, listBurstPieces } from '@/coach/celebration-burst.core';

const PIECE_BASE = 'absolute top-1/2 left-1/2';

const PIECE_CLASS_BY_KIND = {
  none: PIECE_BASE,
  sparks: `${PIECE_BASE} -mt-1 -ml-1 size-2 animate-burst-out`,
  confetti: `${PIECE_BASE} -mt-1.5 -ml-1 h-3 w-2 animate-burst-fall`,
} as const satisfies Record<BurstKind, string>;

const RING_CLASS_BY_KIND = {
  none: 'hidden',
  sparks: 'absolute inset-0 animate-burst-ring rounded-full border-4 border-signal',
  confetti: 'absolute inset-0 animate-burst-ring rounded-full border-4 border-accent',
} as const satisfies Record<BurstKind, string>;

const TINT_CLASS = {
  first: 'block size-full rounded-[2px] bg-signal',
  second: 'block size-full rounded-[2px] bg-accent',
  third: 'block size-full rounded-[2px] bg-recalled',
} as const satisfies Record<BurstTint, string>;

function buildPieceStyle(piece: BurstPiece): CSSProperties & Record<`--burst-${string}`, string> {
  return {
    '--burst-x': `${piece.offsetXPixels}px`,
    '--burst-y': `${piece.offsetYPixels}px`,
    '--burst-drop': `${piece.dropPixels}px`,
    '--burst-turn': `${piece.turnDegrees}deg`,
    animationDelay: `${piece.delayMilliseconds}ms`,
  };
}

interface CelebrationBurstProps {
  kind: BurstKind;
}

// @FollowsBlueprint atom-lookup-variants
export function CelebrationBurst({ kind }: CelebrationBurstProps) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      <span className={RING_CLASS_BY_KIND[kind]} />
      {listBurstPieces(kind).map((piece) => (
        <span key={piece.id} className={PIECE_CLASS_BY_KIND[kind]} style={buildPieceStyle(piece)}>
          <span className={TINT_CLASS[piece.tint]} />
        </span>
      ))}
    </span>
  );
}
