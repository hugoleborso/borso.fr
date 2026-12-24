import { compareSongTallies } from '@domain/setlist-vote.core';
import type { InferResponseType } from 'hono/client';
import { api } from '../api.client';

type VoteBoardResponse = InferResponseType<(typeof api.api.setlists)[':id']['votes']['$get']>;

export type VoteBoard = Extract<VoteBoardResponse, { status: string }>;
export type SongTally = VoteBoard['tallies'][number];

function withoutMember(
  pointsByMember: Readonly<Record<string, number>>,
  memberId: string,
): Record<string, number> {
  const kept: Record<string, number> = {};
  for (const [candidate, points] of Object.entries(pointsByMember)) {
    if (candidate !== memberId) kept[candidate] = points;
  }
  return kept;
}

type ScoredSong = Pick<SongTally, 'songId' | 'pointsByMember'>;

function countScores({ songId, pointsByMember }: ScoredSong): SongTally {
  const values = Object.values(pointsByMember);
  return {
    songId,
    points: values.reduce((running, points) => running + points, 0),
    voterCount: values.length,
    pointsByMember,
  };
}

export function readMemberPoints(board: VoteBoard, memberId: string, songId: string): number {
  const tally = board.tallies.find((candidate) => candidate.songId === songId);
  return tally?.pointsByMember[memberId] ?? 0;
}

export function rankBoard(
  board: VoteBoard,
  memberId: string,
  scored: readonly ScoredSong[],
): VoteBoard {
  const tallies = scored.map(countScores).filter((tally) => tally.voterCount > 0);
  const spent = tallies.reduce(
    (running, tally) => running + (tally.pointsByMember[memberId] ?? 0),
    0,
  );
  return {
    ...board,
    budget: { total: board.budget.total, spent, remaining: board.budget.total - spent },
    tallies: tallies.toSorted(compareSongTallies),
  };
}

// @FollowsBlueprint utils-pure-module
export function applyScoreToBoard(
  board: VoteBoard,
  memberId: string,
  songId: string,
  points: number,
): VoteBoard {
  const existing = board.tallies.find((candidate) => candidate.songId === songId);
  const kept = withoutMember(existing?.pointsByMember ?? {}, memberId);
  const pointsByMember = points > 0 ? { ...kept, [memberId]: points } : kept;
  const others = board.tallies.filter((candidate) => candidate.songId !== songId);
  return rankBoard(board, memberId, [...others, { songId, pointsByMember }]);
}
