/** @Feature sessions */

import type { SessionView } from '../../routes/sessions/session-page.core';

export interface SessionDetailFacts {
  readonly isConcert: boolean;
  readonly view: SessionView;
  readonly isEditRequested: boolean;
}

export interface SessionDetailView {
  readonly isEditingConcert: boolean;
  readonly isFillingScreen: boolean;
  readonly areConcertActionsShown: boolean;
}

function isConcertViewFillingScreen(view: SessionView, isEditRequested: boolean): boolean {
  return view === 'public' || (view === 'details' && !isEditRequested);
}

// @FollowsBlueprint core-view-projection
export function describeSessionDetail(facts: SessionDetailFacts): SessionDetailView {
  const { isConcert, view, isEditRequested } = facts;
  const isEditingConcert = isConcert && view === 'details' && isEditRequested;
  return {
    isEditingConcert,
    isFillingScreen:
      view === 'setlist' || (isConcert && isConcertViewFillingScreen(view, isEditRequested)),
    areConcertActionsShown: isConcert && !isEditingConcert,
  };
}
