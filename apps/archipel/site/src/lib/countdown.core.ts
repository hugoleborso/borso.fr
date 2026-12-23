const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const TWO_DIGITS = 2;

// @FollowsBlueprint core-countdown-from-two-instants
export function secondsUntil(deadline: string | null, now: number): number | null {
  if (deadline === null) return null;
  return Math.max(0, Math.ceil((Date.parse(deadline) - now) / MILLISECONDS_PER_SECOND));
}

export function secondsSince(since: string | null, now: number): number | null {
  if (since === null) return null;
  return Math.max(0, Math.floor((now - Date.parse(since)) / MILLISECONDS_PER_SECOND));
}

export function formatClock(seconds: number | null): string | null {
  if (seconds === null) return null;
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = seconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(rest).padStart(TWO_DIGITS, '0')}`;
}
