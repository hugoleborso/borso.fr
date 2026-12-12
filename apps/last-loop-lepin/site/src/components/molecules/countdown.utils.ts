const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
const SECONDS_PER_DAY = HOURS_PER_DAY * SECONDS_PER_HOUR;
const SWITCH_TO_HOURS_AT_MINUTES = 100;
const SWITCH_TO_HOURS_AT_SECONDS = SWITCH_TO_HOURS_AT_MINUTES * SECONDS_PER_MINUTE;
const SWITCH_TO_DAYS_AT_HOURS = 100;
const SWITCH_TO_DAYS_AT_SECONDS = SWITCH_TO_DAYS_AT_HOURS * SECONDS_PER_HOUR;
const PAIR_DIGITS = 2;

export type CountdownFormat = 'MM:SS' | 'HH:MM' | 'DD:HH';

export interface CountdownDisplay {
  readonly leftDigits: readonly string[];
  readonly rightDigits: readonly string[];
  readonly format: CountdownFormat;
}

function splitPair(value: number): readonly string[] {
  return `${value}`.padStart(PAIR_DIGITS, '0').split('');
}

function buildDisplay(left: number, right: number, format: CountdownFormat): CountdownDisplay {
  return { leftDigits: splitPair(left), rightDigits: splitPair(right), format };
}

// @FollowsBlueprint core-view-projection
export function projectCountdownDisplay(remainingMs: number): CountdownDisplay {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / MILLISECONDS_PER_SECOND));
  if (totalSeconds >= SWITCH_TO_DAYS_AT_SECONDS) {
    const days = Math.floor(totalSeconds / SECONDS_PER_DAY);
    const hours = Math.floor((totalSeconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
    return buildDisplay(days, hours, 'DD:HH');
  }
  if (totalSeconds >= SWITCH_TO_HOURS_AT_SECONDS) {
    const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
    const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
    return buildDisplay(hours, minutes, 'HH:MM');
  }
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return buildDisplay(minutes, seconds, 'MM:SS');
}
