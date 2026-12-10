import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type DayPlan, parseDayPlan } from './day-plan.core';

const DAY_PLAN_PATH = 'etat/aujourdhui.json';

export interface DayPlanAnswer {
  readonly plan: DayPlan | null;
}

// @FollowsBlueprint service-read-model
export async function readDayPlan(now: Date): Promise<DayPlanAnswer> {
  return { plan: parseDayPlan(await readContentFile(DAY_PLAN_PATH), formatParisDate(now)) };
}
