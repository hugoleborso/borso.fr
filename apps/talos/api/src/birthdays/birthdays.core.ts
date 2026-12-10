import { z } from 'zod';
import { countDaysBetween } from '../helpers/calendar/paris-clock.utils';
import { parseJsonOrNull } from '../helpers/json/json.core';

export interface UpcomingBirthday {
  readonly page: string;
  readonly title: string;
  readonly date: string;
  readonly daysUntil: number;
  readonly age: number | null;
}

export interface BirthdaysDigest {
  readonly generatedAt: string | null;
  readonly birthdays: UpcomingBirthday[];
}

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}/;
const ISO_DAY_LENGTH = 10;
const TITLE_FIELD = 'titre';

const birthdaysFileSchema = z.object({
  genere: z.string().regex(ISO_DAY_PATTERN),
  anniversaires: z.array(z.unknown()).optional(),
});

const upcomingBirthdaySchema = z.object({
  page: z.string().min(1),
  [TITLE_FIELD]: z.string().min(1),
  date: z.string().regex(ISO_DAY_PATTERN),
  dans_jours: z.number().int(),
  age: z.number().int().nullish(),
});

const NO_BIRTHDAYS: BirthdaysDigest = { generatedAt: null, birthdays: [] };

function readUpcomingBirthday(entry: unknown, elapsedDays: number): UpcomingBirthday | null {
  const birthdayEntry = upcomingBirthdaySchema.safeParse(entry);
  if (!birthdayEntry.success) return null;
  const { page, date, dans_jours: daysUntil, age } = birthdayEntry.data;
  return {
    page,
    title: birthdayEntry.data[TITLE_FIELD],
    date: date.slice(0, ISO_DAY_LENGTH),
    daysUntil: daysUntil - elapsedDays,
    age: age ?? null,
  };
}

function measureElapsedDays(generatedAt: string, today: string): number {
  const elapsed = countDaysBetween(generatedAt.slice(0, ISO_DAY_LENGTH), today);
  return Number.isNaN(elapsed) ? 0 : Math.max(0, elapsed);
}

// @FollowsBlueprint core-parse-untrusted
export function parseBirthdays(raw: string | null, today: string): BirthdaysDigest {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing file parses to null and fails the schema below exactly like this early answer.
  if (raw === null) return NO_BIRTHDAYS;
  const birthdaysFile = birthdaysFileSchema.safeParse(parseJsonOrNull(raw));
  if (!birthdaysFile.success) return NO_BIRTHDAYS;
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, an entry the schema cannot read is skipped, so a filled fallback reads exactly like the empty one.
  const { genere, anniversaires: birthdays = [] } = birthdaysFile.data;
  const elapsedDays = measureElapsedDays(genere, today);
  return {
    generatedAt: genere,
    birthdays: birthdays
      .map((entry) => readUpcomingBirthday(entry, elapsedDays))
      .filter((birthday) => birthday !== null)
      .filter((birthday) => birthday.daysUntil >= 0),
  };
}
