import type { NamedPages } from '@domain/markdown-page.core';
import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { parseWeekLoad, type WeekLoad } from './week-load.core';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const WEEK_LOAD_PATH = 'etat/semaine.json';

export interface WeekLoadAnswer {
  readonly week: WeekLoad | null;
}

// @FollowsBlueprint service-read-model
export async function readWeekLoad(now: Date): Promise<WeekLoadAnswer & NamedPages> {
  const stored = await readContentFile(WEEK_LOAD_PATH);
  addWideEventFields({ 'week_load.is_stored': stored !== null });
  return await attachPageTitlesToOne({ week: parseWeekLoad(stored, formatParisDate(now)) });
}
