import type { WrittenApiRoot } from '@domain/stale-scope.core';
import type { ToldRefusal } from '../../lib/band/told-refusals.core';
import { readInspirationRefusalBody } from '../../lib/queries/inspiration-refusal.core';
import { readSketchRefusalBody } from '../../lib/queries/sketch-refusal.core';
import { readTrackHolder } from '../../lib/queries/song-save-refusal.core';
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

export type RefusalSentenceKey =
  | 'common.changesRefused'
  | 'common.changeNotSaved'
  | 'common.changeRefused'
  | 'common.alreadyDeleted'
  | 'common.changeOnDeleted';

// @FollowsBlueprint core-label-key
export function selectRefusalSentenceKey(
  {
    canSendAgain,
    deleted,
    isDeletion,
  }: Pick<ToldRefusal, 'canSendAgain' | 'deleted' | 'isDeletion'>,
  isAlone: boolean,
): RefusalSentenceKey {
  if (!isAlone) return 'common.changesRefused';
  if (deleted !== null) return isDeletion ? 'common.alreadyDeleted' : 'common.changeOnDeleted';
  return canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused';
}

// @FollowsBlueprint core-decision
export function hasRefusalReason(answer: unknown): boolean {
  return [readTrackHolder, readInspirationRefusalBody, readSketchRefusalBody].some(
    (read) => read(answer) !== null,
  );
}

// @FollowsBlueprint core-decision
export function hasMoreToShow({
  typedTexts,
  typedNumbers,
  canSendAgain,
}: Pick<ToldRefusal, 'typedTexts' | 'typedNumbers' | 'canSendAgain'>): boolean {
  return canSendAgain || typedTexts.length + typedNumbers.length > 0;
}
