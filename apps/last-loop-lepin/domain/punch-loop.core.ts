const MILLISECONDS_PER_MINUTE = 60_000;
const FIRST_LOOP_INDEX = 1;

export interface PunchLoopTiming {
  readonly startsAt: Date | string;
  readonly intervalMinutes: number;
}

// @FollowsBlueprint domain-shared-selection
export function selectPunchLoopIndex(timing: PunchLoopTiming, nowMs: number): number {
  const elapsedMs = Math.max(0, nowMs - new Date(timing.startsAt).getTime());
  return (
    Math.floor(elapsedMs / (timing.intervalMinutes * MILLISECONDS_PER_MINUTE)) + FIRST_LOOP_INDEX
  );
}

export function hasPunchedLoop(lastPunchedLoop: number, loopIndex: number): boolean {
  return lastPunchedLoop >= loopIndex;
}
