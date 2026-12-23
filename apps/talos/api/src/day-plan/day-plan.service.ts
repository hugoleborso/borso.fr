import type { NamedPages } from '@domain/markdown-page.core';
import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type DayPlan, parseDayPlan } from './day-plan.core';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const DAY_PLAN_PATH = 'etat/aujourdhui.json';

export interface DayPlanAnswer {
  readonly plan: DayPlan | null;
}

// @FollowsBlueprint service-read-model
export async function readDayPlan(now: Date): Promise<DayPlanAnswer & NamedPages> {
  const stored = await readContentFile(DAY_PLAN_PATH);
  addWideEventFields({ 'day_plan.is_stored': stored !== null });
  return await attachPageTitlesToOne({ plan: parseDayPlan(stored, formatParisDate(now)) });
}
