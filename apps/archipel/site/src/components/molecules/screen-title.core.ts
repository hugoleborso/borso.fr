import { countWrappedLines } from '@site/lib/text-room.utils';

export type TitleFit = 'one-line' | 'two-lines' | 'three-lines' | 'four-lines';

interface TitleStep {
  readonly fit: TitleFit;
  readonly longest: number;
  readonly lines: number;
  readonly letterPixels: number;
}

const ROOM_BESIDE_AN_ASIDE_AT_375_PIXELS = 255;
const TITLE_STEPS: readonly TitleStep[] = [
  { fit: 'one-line', longest: 13, lines: 1, letterPixels: 23 },
  { fit: 'two-lines', longest: 28, lines: 2, letterPixels: 20 },
  { fit: 'three-lines', longest: 40, lines: 3, letterPixels: 14 },
];

// @FollowsBlueprint core-decision
export function selectTitleFit(title: string, hasAside: boolean): TitleFit {
  if (!hasAside) return 'one-line';
  const step = TITLE_STEPS.find(
    ({ longest, lines, letterPixels }) =>
      title.length <= longest &&
      countWrappedLines(title, 'fraunces', ROOM_BESIDE_AN_ASIDE_AT_375_PIXELS / letterPixels) <=
        lines,
  );
  return step?.fit ?? 'four-lines';
}
