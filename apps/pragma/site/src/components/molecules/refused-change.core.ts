import type { WrittenApiRoot } from '@domain/stale-scope.core';

const SECTION_LABEL_KEYS = {
  audience: 'nav.sessions',
  'band-links': 'bandLinks.title',
  bars: 'nav.bars',
  compositions: 'nav.compos',
  'concert-registrations': 'nav.sessions',
  'gear-items': 'gear.title',
  improvements: 'nav.improvements',
  inspirations: 'nav.inspirations',
  instruments: 'nav.instruments',
  mastery: 'nav.mastery',
  me: 'account.title',
  members: 'nav.members',
  outreach: 'nav.bars',
  sessions: 'nav.sessions',
  setlists: 'nav.setlists',
  sketches: 'nav.compos',
  songs: 'nav.songs',
  takes: 'takes.title',
  tasks: 'nav.tasks',
  'transition-comments': 'nav.setlists',
} as const satisfies Record<WrittenApiRoot, string>;

const OTHER_SECTION_LABEL_KEY = 'account.title';

export type SectionLabelKey = (typeof SECTION_LABEL_KEYS)[WrittenApiRoot];

function hasSectionLabel(root: string): root is WrittenApiRoot {
  return Object.hasOwn(SECTION_LABEL_KEYS, root);
}

// @FollowsBlueprint core-label-key
export function selectSectionLabelKey(root: string): SectionLabelKey {
  return hasSectionLabel(root) ? SECTION_LABEL_KEYS[root] : OTHER_SECTION_LABEL_KEY;
}
