import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { parseWeekLoad, type WeekLoad } from './week-load.core';

const WEEK_LOAD_PATH = 'etat/semaine.json';

export interface WeekLoadAnswer {
  readonly week: WeekLoad | null;
}

// @FollowsBlueprint service-read-model
export async function readWeekLoad(now: Date): Promise<WeekLoadAnswer> {
  return { week: parseWeekLoad(await readContentFile(WEEK_LOAD_PATH), formatParisDate(now)) };
}
