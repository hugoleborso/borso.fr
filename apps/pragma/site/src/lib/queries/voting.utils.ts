import {
  computeBudget,
  proposeClosing,
  resolveTargetSongCount,
  tally,
  type SongTally,
} from '@domain/setlist-tally.core';
import { resolveSetlistStatus } from '@domain/setlist-vote.core';
import type { BandRow } from '../band/band-lists.setup';

export type { SongTally } from '@domain/setlist-tally.core';

type Vote = BandRow<'setlistVotes'>;

export interface VoteBoard {
  readonly status: 'voting' | 'locked';
  readonly targetSongCount: number;
  readonly budget: { readonly total: number; readonly spent: number; readonly remaining: number };
  readonly tallies: readonly SongTally[];
  readonly lastScoredAt: string | null;
}

export function readMemberPoints(board: VoteBoard, memberId: string, songId: string): number {
  const found = board.tallies.find((candidate) => candidate.songId === songId);
  return found?.pointsByMember[memberId] ?? 0;
}

// @FollowsBlueprint utils-pure-module
export function buildVoteBoard(
  setlist: Pick<BandRow<'setlists'>, 'status' | 'targetSongCount'>,
  votes: readonly Vote[],
  memberId: string,
): VoteBoard {
  const own = votes.filter((vote) => vote.memberId === memberId && vote.points > 0);
  return {
    status: resolveSetlistStatus(setlist.status),
    targetSongCount: resolveTargetSongCount(setlist.targetSongCount),
    budget: computeBudget(setlist.targetSongCount, own),
    tallies: tally(votes),
    lastScoredAt:
      own
        .map((vote) => vote.updatedAt)
        .toSorted()
        .at(-1) ?? null,
  };
}

// @FollowsBlueprint utils-pure-module
export function selectClosingProposal(board: VoteBoard | undefined) {
  const hasVotes = board !== undefined && board.tallies.length > 0;
  return hasVotes ? proposeClosing(board.tallies, board.targetSongCount) : undefined;
}
