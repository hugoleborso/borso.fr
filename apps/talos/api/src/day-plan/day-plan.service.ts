import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type DayPlan, parseDayPlan } from './day-plan.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const DAY_PLAN_PATH = 'etat/aujourdhui.json';

export interface DayPlanAnswer {
  readonly plan: DayPlan | null;
}

// @FollowsBlueprint service-read-model
export async function readDayPlan(now: Date): Promise<DayPlanAnswer> {
  const stored = await readContentFile(DAY_PLAN_PATH);
  addWideEventFields({ 'day_plan.is_stored': stored !== null });
  return { plan: parseDayPlan(stored, formatParisDate(now)) };
}
