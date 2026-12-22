import type { BoardMark } from '@/components/atoms/board-mark.utils';
import { uciToSquare } from '@/openings/uciSquare.utils';
import type { ReviewStatus } from '@/review/review-machine.utils';
import type { Side } from '@/state/persistedState.utils';

const TOP_RIGHT_SQUARE_BY_SIDE = {
  white: 'h8',
  black: 'a1',
} as const satisfies Record<Side, string>;

// @FollowsBlueprint utils-pure-module
export function selectReviewMark(
  status: ReviewStatus,
  readerSide: Side,
  shownWrongMoveUci: string | null,
): BoardMark | null {
  if (status === 'recalled') return { tone: 'recalled', square: null };
  if (status !== 'missed') return null;
  return {
    tone: 'missed',
    square:
      shownWrongMoveUci === null
        ? TOP_RIGHT_SQUARE_BY_SIDE[readerSide]
        : uciToSquare(shownWrongMoveUci),
  };
}
