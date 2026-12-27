const MILLISECONDS_PER_MINUTE = 60_000;
const FIRST_LOOP_INDEX = 1;

export interface PunchLoopTiming {
  readonly startsAt: Date | string;
  readonly intervalMinutes: number;
}

/**
 * @Blueprint domain-shared-selection
 * @BlueprintName Selection Both Sides Read
 * @BlueprintUsage Use for the rule that selects the one value a screen and an endpoint must agree on.
 * @BlueprintDescription Lives at the workspace level rather than inside either side, because the screen shows the loop a punch will count for and the endpoint records it, and two copies of the rule would drift. It takes the date as either a `Date` or the string a payload carries, which is what lets the API call it on a row from the database and the site call it on the same row after `JSON`. It takes the clock as an argument, so it stays pure. Once a single side reads such a rule, it moves into that side.
 */
export function selectPunchLoopIndex(timing: PunchLoopTiming, nowMs: number): number {
  const elapsedMs = Math.max(0, nowMs - new Date(timing.startsAt).getTime());
  return (
    Math.floor(elapsedMs / (timing.intervalMinutes * MILLISECONDS_PER_MINUTE)) + FIRST_LOOP_INDEX
  );
}

export function hasPunchedLoop(lastPunchedLoop: number, loopIndex: number): boolean {
  return lastPunchedLoop >= loopIndex;
}
