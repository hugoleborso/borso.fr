/** @Feature practice-mode */

import type { ReadOutcome } from '../../lib/read-outcome.utils';
import type { PracticeCurrentView } from './practice-mode.core';

export interface PracticeReads {
  readonly session: ReadOutcome;
  readonly setlists: ReadOutcome;
  readonly entries: ReadOutcome;
}

export interface PracticeReadView {
  readonly isLoading: boolean;
  readonly songsOutcome: ReadOutcome;
}

// @FollowsBlueprint core-view-projection
export function describePracticeReads(reads: PracticeReads): PracticeReadView {
  const songsOutcome = reads.setlists === 'read' ? reads.entries : reads.setlists;
  return {
    isLoading: reads.session === 'loading' || songsOutcome === 'loading',
    songsOutcome,
  };
}

export interface PracticeOffer {
  readonly isOffered: boolean;
  readonly songsOutcome: ReadOutcome;
}

// @FollowsBlueprint core-decision
export function selectSongToPractise(
  current: PracticeCurrentView | null,
  { isOffered, songsOutcome }: PracticeOffer,
): PracticeCurrentView | null {
  return isOffered && songsOutcome === 'read' ? current : null;
}
