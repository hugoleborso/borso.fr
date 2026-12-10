import type { Focus, FocusItem } from '@domain/focus.core';
import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { readMemoryFocus, recordPwaChanges } from '../memory/memory-pwa.service';
import { type FocusCandidates, parseFocusCandidates } from './focus-candidates.core';
import { projectStoredFocus } from './focus.core';

const FOCUS_COMMIT_MESSAGE = 'pwa : focus mis à jour';
const FOCUS_CANDIDATES_PATH = 'etat/focus-candidats.json';

// @FollowsBlueprint service-orchestration
export async function readFocus(): Promise<Focus> {
  return projectStoredFocus(await readMemoryFocus());
}

export async function readFocusCandidates(): Promise<FocusCandidates> {
  return parseFocusCandidates(await readContentFile(FOCUS_CANDIDATES_PATH));
}

export async function replaceFocus(focusItems: readonly FocusItem[], now: Date): Promise<Focus> {
  await recordPwaChanges(
    FOCUS_COMMIT_MESSAGE,
    [{ op: 'focus.replace', items: [...focusItems], updatedOn: formatParisDate(now) }],
    now,
  );
  return projectStoredFocus(await readMemoryFocus());
}
