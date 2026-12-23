import { openScreen, type Place } from '../lib/navigation.core';

const REFUSAL_VIEW = 'refus';

// @FollowsBlueprint core-view-intent
export function isRefusalView(view: string | null): boolean {
  return view === REFUSAL_VIEW;
}

export function openRefusal(successId: string): Place {
  return { ...openScreen('feed'), view: REFUSAL_VIEW, successId };
}
