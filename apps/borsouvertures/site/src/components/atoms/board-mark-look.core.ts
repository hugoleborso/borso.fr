import type { ReviewOutcome } from '@domain/review-event.core';
import type { BoardMarkTone } from './board-mark.utils';
import { type GradeLook, selectGradeLook } from './grade-look.core';

export interface BoardMarkLook {
  discClass: string;
  ringClass: string;
  lateRingClass: string;
  glyphPath: string;
  labelKey: 'board.mark.recalled' | 'board.mark.missed' | GradeLook['labelKey'];
}

const MARK_CLASS =
  'pointer-events-none absolute z-10 rounded-badge outline-3 outline-mark-ring animate-board-mark-in';

const RING_CLASS =
  'pointer-events-none absolute z-5 aspect-square rounded-badge border-4 motion-reduce:hidden';

const LOOK_BY_OUTCOME: Record<ReviewOutcome, BoardMarkLook> = {
  recalled: {
    discClass: MARK_CLASS + ' bg-recalled text-on-recalled',
    ringClass: RING_CLASS + ' border-recalled animate-board-ring',
    lateRingClass: RING_CLASS + ' border-shard-first opacity-0 animate-board-ring-late',
    glyphPath: 'M6.5 12.5l3.7 3.7 7.3-8',
    labelKey: 'board.mark.recalled',
  },
  missed: {
    discClass: MARK_CLASS + ' bg-missed text-on-missed',
    ringClass: 'hidden',
    lateRingClass: 'hidden',
    glyphPath: 'M8 8l8 8M16 8l-8 8',
    labelKey: 'board.mark.missed',
  },
};

// @FollowsBlueprint core-appearance
export function selectBoardMarkLook(tone: BoardMarkTone): BoardMarkLook {
  if (tone === 'recalled' || tone === 'missed') return LOOK_BY_OUTCOME[tone];
  const { colourClass, glyphPath, labelKey } = selectGradeLook(tone);
  return {
    discClass: MARK_CLASS + ' ' + colourClass,
    ringClass: 'hidden',
    lateRingClass: 'hidden',
    glyphPath,
    labelKey,
  };
}
