import type { Focus, FocusItem } from '@domain/focus.core';
import { readContentFile } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { readMemoryFocus, recordPwaChanges } from '../memory/memory-pwa.service';
import { type FocusCandidates, parseFocusCandidates } from './focus-candidates.core';
import { projectStoredFocus } from './focus.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const FOCUS_COMMIT_MESSAGE = 'pwa : focus mis à jour';
const FOCUS_CANDIDATES_PATH = 'etat/focus-candidats.json';

// @FollowsBlueprint service-orchestration
export async function readFocus(): Promise<Focus> {
  const focus = await readMemoryFocus();
  addWideEventFields({ 'focus.items': focus.items.length });
  return projectStoredFocus(focus);
}

export async function readFocusCandidates(): Promise<FocusCandidates> {
  const stored = await readContentFile(FOCUS_CANDIDATES_PATH);
  addWideEventFields({ 'focus.has_candidates': stored !== null });
  return parseFocusCandidates(stored);
}

export async function replaceFocus(focusItems: readonly FocusItem[], now: Date): Promise<Focus> {
  addWideEventFields({ 'focus.items': focusItems.length });
  await recordPwaChanges(
    FOCUS_COMMIT_MESSAGE,
    [{ op: 'focus.replace', items: [...focusItems], updatedOn: formatParisDate(now) }],
    now,
  );
  return projectStoredFocus(await readMemoryFocus());
}
