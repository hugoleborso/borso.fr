import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { type BirthdaysDigest, parseBirthdays } from './birthdays.core';

const BIRTHDAYS_PATH = 'etat/anniversaires.json';

// @FollowsBlueprint service-read-model
export async function readBirthdays(now: Date): Promise<BirthdaysDigest> {
  return parseBirthdays(await readContentFile(BIRTHDAYS_PATH), formatParisDate(now));
}
