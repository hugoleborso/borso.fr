/** @Feature sketches */

import type { ReadOutcome } from '../../lib/read-outcome.utils';

// @FollowsBlueprint core-decision
export function isTimelineKnown(clips: readonly object[], libraryOutcome: ReadOutcome): boolean {
  return clips.length === 0 || libraryOutcome === 'read';
}
