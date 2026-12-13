import { readWeather, type Weather } from '@domain/weather.core';
import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

export type WeekVerdict = 'light' | 'normal' | 'busy';
export type WeekEveningKind = 'meeting' | 'block';

export interface WeekDay {
  readonly date: string;
  readonly meetingHours: number;
  readonly hoursToConfirm: number;
  readonly evening: string | null;
  readonly eveningKind: WeekEveningKind | null;
  readonly load: Weather | null;
  readonly sport: string | null;
}

export interface WeekLoad {
  readonly generatedAt: string;
  readonly from: string;
  readonly to: string;
  readonly score: number | null;
  readonly verdict: WeekVerdict | null;
  readonly advice: string | null;
  readonly deadlineCount: number | null;
  readonly days: readonly WeekDay[];
}

const LOWEST_SCORE = 1;
const HIGHEST_SCORE = 5;
const NO_HOURS = 0;

const VERDICT_BY_STATE_WORD: ReadonlyMap<unknown, WeekVerdict> = new Map([
  ['legere', 'light'],
  ['normale', 'normal'],
  ['chargee', 'busy'],
]);

const EVENING_KIND_BY_STATE_WORD = {
  reunion: 'meeting',
  bloc: 'block',
} as const satisfies Record<string, WeekEveningKind>;

const presentTextSchema = z.string().min(1).nullable().catch(null);
const hoursSchema = z.number().nonnegative().catch(NO_HOURS);

const weekLoadFileSchema = z.object({
  genere: z.string().min(1),
  du: z.iso.date(),
  au: z.iso.date(),
  note: z.number().int().min(LOWEST_SCORE).max(HIGHEST_SCORE).nullable().catch(null),
  verdict: z.string().nullable().catch(null),
  conseil: presentTextSchema,
  echeances: z.number().int().nonnegative().nullable().catch(null),
  jours: z.array(z.unknown()).catch([]),
});

const weekDaySchema = z.object({
  date: z.iso.date(),
  heures_reunion: hoursSchema,
  heures_a_confirmer: hoursSchema,
  soiree: presentTextSchema,
  soiree_type: z.enum(['reunion', 'bloc']).nullable().catch(null),
  charge: z.string().nullable().catch(null),
  sport: presentTextSchema,
});

function readWeekDay(entry: unknown): WeekDay | null {
  const dayEntry = weekDaySchema.safeParse(entry);
  if (!dayEntry.success) return null;
  return {
    date: dayEntry.data.date,
    meetingHours: dayEntry.data.heures_reunion,
    hoursToConfirm: dayEntry.data.heures_a_confirmer,
    evening: dayEntry.data.soiree,
    eveningKind:
      dayEntry.data.soiree_type === null
        ? null
        : EVENING_KIND_BY_STATE_WORD[dayEntry.data.soiree_type],
    load: readWeather(dayEntry.data.charge),
    sport: dayEntry.data.sport,
  };
}

function isWithin(today: string, firstDay: string, lastDay: string): boolean {
  return firstDay <= today && today <= lastDay;
}

// @FollowsBlueprint core-parse-untrusted
export function parseWeekLoad(raw: string | null, today: string): WeekLoad | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing state parses to null and fails the schema below exactly like this early answer.
  if (raw === null) return null;
  const weekFile = weekLoadFileSchema.safeParse(parseJsonOrNull(raw));
  if (!weekFile.success || !isWithin(today, weekFile.data.du, weekFile.data.au)) return null;
  const { genere, du, au, note, verdict, conseil, echeances, jours } = weekFile.data;
  return {
    generatedAt: genere,
    from: du,
    to: au,
    score: note,
    verdict: VERDICT_BY_STATE_WORD.get(verdict) ?? null,
    advice: conseil,
    deadlineCount: echeances,
    days: jours
      .map((entry) => readWeekDay(entry))
      .filter((day) => day !== null)
      .toSorted((left, right) => left.date.localeCompare(right.date)),
  };
}
