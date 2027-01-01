/** @Feature setlist-voting */

export type VotePageState = 'loading' | 'voting' | 'closing' | 'locked';

export interface VotePageInputs {
  readonly hasBoard: boolean;
  readonly status: 'voting' | 'locked';
  readonly isClosingOpen: boolean;
}

// @FollowsBlueprint core-decision
export function selectVotePageState(inputs: VotePageInputs): VotePageState {
  if (!inputs.hasBoard) return 'loading';
  if (inputs.isClosingOpen && inputs.status === 'voting') return 'closing';
  return inputs.status === 'voting' ? 'voting' : 'locked';
}

export type VotePanel = 'ballot' | 'results';

export const DEFAULT_VOTE_PANEL: VotePanel = 'ballot';

export interface BallotFacts {
  readonly isVoting: boolean;
  readonly panel: VotePanel;
  readonly isMemberKnown: boolean;
  readonly isDeck: boolean;
  readonly areSongsRead: boolean;
}

export interface BallotView {
  readonly isShown: boolean;
  readonly isCardAlone: boolean;
  readonly isDeckShown: boolean;
  readonly isListShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeBallot(facts: BallotFacts): BallotView {
  const isShown = facts.isVoting && facts.panel === 'ballot' && facts.isMemberKnown;
  const hasSongs = isShown && facts.areSongsRead;
  return {
    isShown,
    isCardAlone: isShown && facts.isDeck,
    isDeckShown: hasSongs && facts.isDeck,
    isListShown: hasSongs && !facts.isDeck,
  };
}

export function isTallyShown(state: VotePageState, panel: VotePanel): boolean {
  return state === 'locked' || (state === 'voting' && panel === 'results');
}

export type VoteHeaderAction = 'back-to-vote' | 'close-vote' | 'open-vote';

const HEADER_ACTION_BY_STATE = {
  loading: 'open-vote',
  voting: 'close-vote',
  closing: 'back-to-vote',
  locked: 'open-vote',
} as const satisfies Readonly<Record<VotePageState, VoteHeaderAction>>;

export function selectVoteHeaderAction(state: VotePageState): VoteHeaderAction {
  return HEADER_ACTION_BY_STATE[state];
}

export type CloseIntent = 'review-proposal' | 'lock-unchanged';

export function selectCloseIntent(scoredSongCount: number): CloseIntent {
  return scoredSongCount > 0 ? 'review-proposal' : 'lock-unchanged';
}

export function projectPointsBySongId(
  songs: readonly { readonly id: string }[],
  readPoints: (songId: string) => number,
): Record<string, number> {
  return Object.fromEntries(songs.map((song) => [song.id, readPoints(song.id)]));
}
