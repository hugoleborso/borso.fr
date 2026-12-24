import type { WrittenApiRoot } from '@domain/stale-scope.core';
import type { RefusedChange } from '../../lib/outbox.core';
import type { TypedNumbers } from '../../lib/typed-texts.core';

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
  takes: 'sessions.view.takes',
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

const TYPED_NUMBER_LABEL_KEYS = {
  capacity: 'sessions.capacity',
  capo: 'setlist.capo',
  targetSongCount: 'voting.targetSongCount',
  friendsCountPerMember: 'sessions.friendsCountPerMember',
  startSeconds: 'inspirations.fields.start',
  endSeconds: 'inspirations.fields.end',
  score: 'mastery.score',
} as const satisfies Record<TypedNumbers['name'], string>;

export type TypedNumberLabelKey =
  | (typeof TYPED_NUMBER_LABEL_KEYS)[TypedNumbers['name']]
  | 'bars.capacity';

// @FollowsBlueprint core-label-key
export function selectNumberLabelKey(
  root: string,
  name: TypedNumbers['name'],
): TypedNumberLabelKey {
  const isBarCapacity = root === 'bars' && name === 'capacity';
  return isBarCapacity ? 'bars.capacity' : TYPED_NUMBER_LABEL_KEYS[name];
}

const LONGEST_TEXT_SHOWN_WHOLE = 24;
const MOST_LINES_SHOWN_WHOLE = 1;

// @FollowsBlueprint core-decision
export function isShortEnoughToShow(refused: readonly RefusedChange[]): boolean {
  const texts = refused.flatMap((change) => change.typedTexts);
  const lines = texts.flatMap((text) => text.split('\n'));
  const numbers = refused.flatMap((change) => change.typedNumbers);
  return (
    refused.length <= 1 &&
    lines.length + numbers.length <= MOST_LINES_SHOWN_WHOLE &&
    lines.every((line) => line.length <= LONGEST_TEXT_SHOWN_WHOLE)
  );
}
