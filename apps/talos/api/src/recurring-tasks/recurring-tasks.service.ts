import { readContentFile } from '../content/content.service';
import { parseRecurringTasks, type RecurringTasks } from './recurring-tasks.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const RECURRING_TASKS_PATH = 'etat/recurrentes.json';

// @FollowsBlueprint service-read-model
export async function readRecurringTasks(): Promise<RecurringTasks> {
  const stored = await readContentFile(RECURRING_TASKS_PATH);
  addWideEventFields({ 'recurring_tasks.is_stored': stored !== null });
  return parseRecurringTasks(stored);
}
