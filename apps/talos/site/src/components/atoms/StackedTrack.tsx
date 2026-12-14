import type { JSX } from 'react';

export interface StackedTrackProps {
  readonly filledShare: number;
  readonly pendingShare: number;
}

const PERCENT = 100;

function toWidth(share: number): string {
  return `${String(share * PERCENT)}%`;
}

// @FollowsBlueprint atom-plain
export function StackedTrack({ filledShare, pendingShare }: StackedTrackProps): JSX.Element {
  return (
    <span aria-hidden="true" className="flex h-2 rounded-full bg-sunk overflow-hidden">
      <span
        data-track-filled=""
        className="block h-full bg-ink"
        style={{ width: toWidth(filledShare) }}
      />
      <span
        data-track-pending=""
        className="block h-full bg-[repeating-linear-gradient(135deg,var(--color-line-strong)_0_3px,transparent_3px_6px)]"
        style={{ width: toWidth(pendingShare) }}
      />
    </span>
  );
}
