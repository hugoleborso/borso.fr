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

// @FollowsBlueprint atom-text-sized-by-its-box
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
