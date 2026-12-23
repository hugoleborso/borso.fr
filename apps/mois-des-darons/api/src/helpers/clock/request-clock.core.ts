const CLOCK_SHIFT = /^-?\d{1,13}$/u;

export interface RequestClockFacts {
  readonly isTestClockAllowed: boolean;
  readonly clockCookie: string;
  readonly realNow: Date;
}

export function composeClockCookie(wantedNow: Date, realNow: Date): string {
  return String(wantedNow.getTime() - realNow.getTime());
}

// @FollowsBlueprint core-decision
export function selectRequestNow(facts: RequestClockFacts): Date {
  if (!facts.isTestClockAllowed || !CLOCK_SHIFT.test(facts.clockCookie)) return facts.realNow;
  return new Date(facts.realNow.getTime() + Number(facts.clockCookie));
}
