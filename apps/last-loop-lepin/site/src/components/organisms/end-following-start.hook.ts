import { useState } from 'react';
import { type EditionSchedule, moveEndsAtWithStartsAt } from './edition-form.core';

export interface EndFollowingStart {
  readonly followStart: (current: EditionSchedule, nextStartsAt: string) => string;
  readonly releaseStart: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useEndFollowingStart(): EndFollowingStart {
  const [anchor, setAnchor] = useState<EditionSchedule | null>(null);

  function followStart(current: EditionSchedule, nextStartsAt: string): string {
    if (anchor === null) setAnchor(current);
    return moveEndsAtWithStartsAt(anchor ?? current, nextStartsAt);
  }

  function releaseStart(): void {
    setAnchor(null);
  }

  return { followStart, releaseStart };
}
