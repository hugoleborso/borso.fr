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

export interface RefusedNoticeView {
  readonly isDeletionTold: boolean;
  readonly isReasonTold: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeRefusedNotice(
  { deleted }: Pick<ToldRefusal, 'deleted'>,
  isSentenceAbove: boolean,
): RefusedNoticeView {
  const isOnDeleted = deleted !== null;
  return {
    isDeletionTold: isOnDeleted && !isSentenceAbove,
    isReasonTold: !isOnDeleted && !isSentenceAbove,
  };
}

export interface NoticeState {
  readonly isUnfolded: boolean;
  readonly isMessageCut: boolean;
}

export interface RefusedChangesView {
  readonly first: ToldRefusal;
  readonly isAlone: boolean;
  readonly sentenceKey: RefusalSentenceKey;
  readonly isDeletionTold: boolean;
  readonly isReasonTold: boolean;
  readonly isPlaceTold: boolean;
  readonly isWholeAbove: boolean;
  readonly isStandInShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeRefusedChanges(
  refused: readonly ToldRefusal[],
  { isUnfolded, isMessageCut }: NoticeState,
): RefusedChangesView | null {
  const [first, ...others] = refused;
  if (first === undefined) return null;
  const isAlone = others.length === 0;
  const canBeWholeAbove = isAlone && !hasMoreToShow(first);
  const isWholeAbove = canBeWholeAbove && !isUnfolded && !isMessageCut;
  return {
    first,
    isAlone,
    sentenceKey: selectRefusalSentenceKey(first, isAlone),
    isDeletionTold: isAlone && first.deleted !== null,
    isReasonTold: isAlone && first.deleted === null && hasRefusalReason(first.refusedWith),
    isPlaceTold: isAlone && !isUnfolded,
    isWholeAbove,
    isStandInShown: canBeWholeAbove && !isWholeAbove,
  };
}
