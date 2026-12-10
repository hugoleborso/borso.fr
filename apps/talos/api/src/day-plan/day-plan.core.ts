import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

export interface PlannedMeeting {
  readonly startsAt: string;
  readonly title: string;
  readonly prepPage: string | null;
  readonly matters: boolean;
}

export interface DayPlan {
  readonly generatedAt: string;
  readonly date: string;
  readonly place: string | null;
  readonly meetings: readonly PlannedMeeting[];
  readonly todoIds: readonly string[];
}

const TITLE_FIELD = 'titre';
const PLACE_FIELD = 'lieu';
const MEETINGS_FIELD = 'reunions';
const TODO_IDS_FIELD = 'taches';

const dayPlanFileSchema = z.object({
  genere: z.string().min(1),
  date: z.iso.date(),
  [PLACE_FIELD]: z.string().min(1).nullable().catch(null),
  [MEETINGS_FIELD]: z.array(z.unknown()).catch([]),
  [TODO_IDS_FIELD]: z.array(z.unknown()).catch([]),
});

const plannedMeetingSchema = z.object({
  debut: z.iso.datetime({ offset: true }),
  [TITLE_FIELD]: z.string().min(1),
  prepa: z.string().min(1).nullable().catch(null),
  compte: z.boolean().catch(false),
});

function readPlannedMeeting(entry: unknown): PlannedMeeting | null {
  const meetingEntry = plannedMeetingSchema.safeParse(entry);
  if (!meetingEntry.success) return null;
  return {
    startsAt: meetingEntry.data.debut,
    title: meetingEntry.data[TITLE_FIELD],
    prepPage: meetingEntry.data.prepa,
    matters: meetingEntry.data.compte,
  };
}

function isText(entry: unknown): entry is string {
  return typeof entry === 'string';
}

// @FollowsBlueprint core-parse-untrusted
export function parseDayPlan(raw: string | null, today: string): DayPlan | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a missing state parses to null and fails the schema below exactly like this early answer.
  if (raw === null) return null;
  const dayPlanFile = dayPlanFileSchema.safeParse(parseJsonOrNull(raw));
  if (!dayPlanFile.success || dayPlanFile.data.date !== today) return null;
  return {
    generatedAt: dayPlanFile.data.genere,
    date: dayPlanFile.data.date,
    place: dayPlanFile.data[PLACE_FIELD],
    meetings: dayPlanFile.data[MEETINGS_FIELD]
      .map((entry) => readPlannedMeeting(entry))
      .filter((meeting) => meeting !== null),
    todoIds: dayPlanFile.data[TODO_IDS_FIELD].filter(isText),
  };
}
