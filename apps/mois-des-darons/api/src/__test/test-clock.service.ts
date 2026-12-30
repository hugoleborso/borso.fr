import { composeClockCookie } from '../helpers/clock/request-clock.core';

export { CLOCK_COOKIE_NAME } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.setup';

export interface MovedClock {
  readonly now: string;
  readonly cookieValue: string;
}

// @FollowsBlueprint service-clock-injected
export function moveClock(wantedInstant: string, realNow: Date): MovedClock {
  const wantedNow = new Date(wantedInstant);
  return { now: wantedNow.toISOString(), cookieValue: composeClockCookie(wantedNow, realNow) };
}
