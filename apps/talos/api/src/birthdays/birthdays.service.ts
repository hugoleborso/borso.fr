import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type BirthdaysDigest, parseBirthdays } from './birthdays.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const BIRTHDAYS_PATH = 'etat/anniversaires.json';

// @FollowsBlueprint service-read-model
export async function readBirthdays(now: Date): Promise<BirthdaysDigest> {
  const stored = await readContentFile(BIRTHDAYS_PATH);
  addWideEventFields({ 'birthdays.is_stored': stored !== null });
  return parseBirthdays(stored, formatParisDate(now));
}
