import type { WrittenApiRoot } from '@domain/stale-scope.core';
import type { RefusedChange } from '../../lib/outbox.core';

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

const LONGEST_TEXT_SHOWN_WHOLE = 80;
const MOST_TEXTS_SHOWN_WHOLE = 2;

// @FollowsBlueprint core-decision
export function isShortEnoughToShow(refused: readonly RefusedChange[]): boolean {
  const texts = refused.flatMap((change) => change.typedTexts);
  return (
    refused.length <= 1 &&
    texts.length <= MOST_TEXTS_SHOWN_WHOLE &&
    texts.join('').length <= LONGEST_TEXT_SHOWN_WHOLE
  );
}
