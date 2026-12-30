/** @Feature sessions */

import {
  type FreeSlotsView,
  type NamedExclusion,
  nameExclusions,
  selectFreeSlotsView,
} from '../../lib/free-slots.utils';

export interface FreeSlotsPanelFacts {
  readonly isLoaded: boolean;
  readonly slotCount: number;
  readonly excludedMembers: Parameters<typeof nameExclusions>[0];
  readonly members: Parameters<typeof nameExclusions>[1];
}

export interface FreeSlotsPanelView {
  readonly content: FreeSlotsView;
  readonly exclusions: readonly NamedExclusion[];
  readonly isCountShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeFreeSlotsPanel(facts: FreeSlotsPanelFacts): FreeSlotsPanelView {
  const exclusions = nameExclusions(facts.excludedMembers, facts.members);
  const content = selectFreeSlotsView({
    isLoaded: facts.isLoaded,
    slotCount: facts.slotCount,
    exclusions: facts.excludedMembers,
    memberCount: facts.members?.length ?? 0,
  });
  const isCountShown = exclusions.length > 0 && content !== 'no-calendar-at-all';
  return { content, exclusions, isCountShown };
}
