export type MomentDay = 'today' | 'yesterday' | 'earlier';

export interface GameMoment {
  readonly day: MomentDay;
  readonly hours: string;
  readonly minutes: string;
  readonly date: string;
  readonly phraseDate: string;
}

const MILLISECONDS_PER_DAY = 86_400_000;
const SECONDS_PER_MINUTE = 60;
const TWO_DIGITS = 2;

function startOfDay(moment: Date): number {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime();
}

function capitalise(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

function selectDay(moment: Date, now: Date): MomentDay {
  const daysAgo = Math.round((startOfDay(now) - startOfDay(moment)) / MILLISECONDS_PER_DAY);
  if (daysAgo === 0) return 'today';
  return daysAgo === 1 ? 'yesterday' : 'earlier';
}

// @FollowsBlueprint utils-formatter
export function describeGameMoment(iso: string, now: Date, language: string): GameMoment {
  const moment = new Date(iso);
  const date = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    ...(moment.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(moment);
  return {
    day: selectDay(moment, now),
    hours: String(moment.getHours()),
    minutes: String(moment.getMinutes()).padStart(TWO_DIGITS, '0'),
    date: capitalise(date),
    phraseDate: date,
  };
}

export function countMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
}

export function formatShare(share: number, language: string): string {
  return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(
    share,
  );
}

export function formatAverage(value: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
}

interface PointedEntry {
  readonly ownSeat: number;
  readonly winner: number | null;
  readonly seats: readonly { readonly seat: number; readonly points: number | null }[];
}

export function readOwnWinningPoints(entry: PointedEntry): number | null {
  if (entry.winner !== entry.ownSeat) return null;
  return entry.seats.find((seat) => seat.seat === entry.ownSeat)?.points ?? null;
}
