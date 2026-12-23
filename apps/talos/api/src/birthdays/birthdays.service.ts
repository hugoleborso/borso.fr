import type { NamedPages } from '@domain/markdown-page.core';
import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type BirthdaysDigest, parseBirthdays } from './birthdays.core';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const BIRTHDAYS_PATH = 'etat/anniversaires.json';

// @FollowsBlueprint service-read-model
export async function readBirthdays(now: Date): Promise<BirthdaysDigest & NamedPages> {
  const stored = await readContentFile(BIRTHDAYS_PATH);
  addWideEventFields({ 'birthdays.is_stored': stored !== null });
  return await attachPageTitlesToOne(parseBirthdays(stored, formatParisDate(now)));
}
