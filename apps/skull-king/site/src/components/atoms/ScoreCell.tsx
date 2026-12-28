import type { PointsTone } from '@site/lib/game-scores.core';
import { PointsText } from './PointsText';

export interface ScoreCellProps {
  readonly points: string;
  readonly tone: PointsTone;
  readonly detail: string;
  readonly label: string;
  readonly cellKey: string;
  readonly onPress: () => void;
}

/**
 * @Blueprint atom-text-sized-by-its-box
 * @BlueprintName Atom Text Sized By Its Box
 * @BlueprintUsage Use for a small text that holds on one line in a narrow box, such as a score in a table. Larger text needs nothing: `keepLargeTextInItsBox` measures it.
 * @BlueprintDescription The box is a container and the letters take their size from it, in `cqi`, with the size of the design as the ceiling.
 */
export function ScoreCell({ points, tone, detail, label, cellKey, onPress }: ScoreCellProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-score-cell={cellKey}
      onClick={onPress}
      className="@container flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5"
    >
      <PointsText text={points} tone={tone} size="cell" />
      <span className="text-xs tabular-nums text-muted-2">{detail}</span>
    </button>
  );
}
