import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { useState } from 'react';
import { readAimMoment } from './cities-screen.core';
import { useEscapeKey } from './escape-key.hook';

interface HeldAim {
  readonly kind: ProgressCardKind;
  readonly moment: string;
}

export interface CardAim {
  readonly kind: ProgressCardKind | null;
  readonly aim: (kind: ProgressCardKind) => void;
  readonly cancel: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useCardAim(view: SeatView): CardAim {
  const moment = readAimMoment(view);
  const [held, setHeld] = useState<HeldAim | null>(null);
  const isOver = held !== null && held.moment !== moment;
  if (isOver) setHeld(null);
  const kind = isOver ? null : (held?.kind ?? null);
  const cancel = () => setHeld(null);
  // Stryker disable next-line StringLiteral: equivalent, useEscapeKey only compares the reader with 'layer', so any other string reads as a band.
  useEscapeKey(cancel, 'band');
  return { kind, aim: (aimed) => setHeld({ kind: aimed, moment }), cancel };
}
