import {
  claimSetlistWithin,
  findSetlistById,
  runInOneSetlistTransaction,
} from './setlists.repository';
import { resolveSetlistStatus, SETLIST_LOCKED, SETLIST_VOTING } from '@domain/setlist-vote.core';
import {
  computeBudget,
  judgeScore,
  proposeClosing,
  resolveTargetSongCount,
  type SongTally,
  tally,
  type VoteBudget,
} from '@domain/setlist-tally.core';
import {
  type ScoreWriteIntent,
  selectScoreWriteIntent,
  selectLastScoredAt,
  selectWriteOutcome,
  type WriteOutcome,
} from './voting.core';
import type { DatabaseExecutor } from '../database/client';
import type { SeenValues } from '../helpers/persistence/seen-change.core';

import {
  deleteVotesOfMember,
  deleteVotesOfSong,
  deleteVoteWithin,
  listAllVotes,
  listVotesOfMember,
  listVotesOfMemberWithin,
  listVotesOfSetlist,
  listVotesOfSetlistWithin,
  replaceEntriesWithProposalWithin,
  updateVoteSettings,
  upsertVoteWithin,
  type VoteRow,
} from './voting.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export async function deleteVotesOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteVotesOfMember(executor, memberId);
}

export async function deleteVotesOfDeletedSong(
  executor: DatabaseExecutor,
  songId: string,
): Promise<void> {
  await deleteVotesOfSong(executor, songId);
}

// @FollowsBlueprint service-passthrough
export async function getAllVotes(): Promise<VoteRow[]> {
  const votes = await listAllVotes();
  addWideEventFields({ 'vote.listed': votes.length });
  return votes;
}

export interface VoteBoard {
  readonly status: 'voting' | 'locked';
  readonly targetSongCount: number;
  readonly budget: VoteBudget;
  readonly tallies: SongTally[];
  readonly lastScoredAt: string | null;
}

export type VoteBoardOutcome = { kind: 'ok'; board: VoteBoard } | { kind: 'setlist-not-found' };

// @FollowsBlueprint service-orchestration
export async function readVoteBoard(
  setlistId: string,
  memberId: string,
): Promise<VoteBoardOutcome> {
  addWideEventFields({ 'setlist.id': setlistId });
  const setlist = await findSetlistById(setlistId);
  if (setlist === null) return { kind: 'setlist-not-found' };
  const [allVotes, votesOfMember] = await Promise.all([
    listVotesOfSetlist(setlistId),
    listVotesOfMember(setlistId, memberId),
  ]);
  addWideEventFields({ 'vote.listed': allVotes.length, 'vote.own': votesOfMember.length });
  return {
    kind: 'ok',
    board: {
      status: resolveSetlistStatus(setlist.status),
      targetSongCount: resolveTargetSongCount(setlist.targetSongCount),
      budget: computeBudget(setlist.targetSongCount, votesOfMember),
      tallies: tally(allVotes),
      lastScoredAt: selectLastScoredAt(votesOfMember),
    },
  };
}

export type VoteStatusOutcome = { kind: 'ok' } | { kind: 'setlist-not-found' };

export async function setVoteStatus(params: {
  readonly setlistId: string;
  readonly status?: 'voting' | 'locked' | undefined;
  readonly targetSongCount: number | null;
  readonly seen?: SeenValues | undefined;
}): Promise<VoteStatusOutcome> {
  addWideEventFields({
    'setlist.id': params.setlistId,
    'vote.status': params.status,
    'vote.target_songs': params.targetSongCount,
  });
  const updated = await updateVoteSettings(
    params.setlistId,
    { status: params.status, targetSongCount: params.targetSongCount ?? undefined },
    params.seen,
  );
  return STATUS_OUTCOME_BY_WRITE[selectWriteOutcome(updated)];
}

const STATUS_OUTCOME_BY_WRITE: Readonly<Record<WriteOutcome, VoteStatusOutcome>> = {
  missing: { kind: 'setlist-not-found' },
  written: { kind: 'ok' },
};

export type ScoreOutcome =
  | { kind: 'ok'; budget: VoteBudget }
  | { kind: 'setlist-not-found' }
  | { kind: 'not-voting' }
  | { kind: 'budget-exhausted'; budget: VoteBudget };

interface SongScore {
  readonly setlistId: string;
  readonly memberId: string;
  readonly songId: string;
  readonly points: number;
  readonly now: Date;
}

export async function scoreSong(params: SongScore): Promise<ScoreOutcome> {
  addWideEventFields({
    'setlist.id': params.setlistId,
    'song.id': params.songId,
    'vote.points': params.points,
  });
  return await runInOneSetlistTransaction(async (executor): Promise<ScoreOutcome> => {
    const setlist = await claimSetlistWithin(executor, params.setlistId);
    if (setlist === null) return { kind: 'setlist-not-found' };
    if (resolveSetlistStatus(setlist.status) !== SETLIST_VOTING) return { kind: 'not-voting' };
    const votesOfMember = await listVotesOfMemberWithin(
      executor,
      params.setlistId,
      params.memberId,
    );
    const verdict = judgeScore(
      setlist.targetSongCount,
      votesOfMember,
      params.songId,
      params.points,
    );
    if (verdict.kind === 'budget-exhausted') {
      return { kind: 'budget-exhausted', budget: verdict.budget };
    }
    const write = WRITE_BY_INTENT[selectScoreWriteIntent(params.points)];
    await write(executor, params);
    return { kind: 'ok', budget: verdict.budget };
  });
}

const WRITE_BY_INTENT: Readonly<
  Record<ScoreWriteIntent, (executor: DatabaseExecutor, score: SongScore) => Promise<void>>
> = {
  remove: async (executor, { setlistId, memberId, songId }) => {
    await deleteVoteWithin(executor, setlistId, memberId, songId);
  },
  store: async (executor, { now, ...vote }) => {
    await upsertVoteWithin(executor, { ...vote, updatedAt: now });
  },
};

export type ProposalOutcome =
  | { kind: 'ok'; tallies: SongTally[] }
  | { kind: 'setlist-not-found' }
  | { kind: 'not-voting' }
  | { kind: 'no-votes' };

export async function readClosingProposal(setlistId: string): Promise<ProposalOutcome> {
  addWideEventFields({ 'setlist.id': setlistId });
  const setlist = await findSetlistById(setlistId);
  if (setlist === null) return { kind: 'setlist-not-found' };
  if (resolveSetlistStatus(setlist.status) !== SETLIST_VOTING) return { kind: 'not-voting' };
  const tallies = tally(await listVotesOfSetlist(setlistId));
  if (tallies.length === 0) return { kind: 'no-votes' };
  return { kind: 'ok', tallies: proposeClosing(tallies, setlist.targetSongCount) };
}

export type CloseOutcome =
  | { kind: 'ok' }
  | { kind: 'setlist-not-found' }
  | { kind: 'not-voting' }
  | { kind: 'no-votes' };

export async function closeVote(params: {
  readonly setlistId: string;
  readonly songIds: readonly string[];
  readonly entryIds?: readonly string[] | undefined;
}): Promise<CloseOutcome> {
  addWideEventFields({ 'setlist.id': params.setlistId, 'vote.songs_kept': params.songIds.length });
  return await runInOneSetlistTransaction(async (executor): Promise<CloseOutcome> => {
    const setlist = await claimSetlistWithin(executor, params.setlistId);
    if (setlist === null) return { kind: 'setlist-not-found' };
    if (resolveSetlistStatus(setlist.status) !== SETLIST_VOTING) return { kind: 'not-voting' };
    const scored = tally(await listVotesOfSetlistWithin(executor, params.setlistId));
    if (scored.length === 0) return { kind: 'no-votes' };
    const proposed = params.songIds.map((songId, position) => ({
      id: params.entryIds?.[position],
      songId,
      position,
    }));
    await replaceEntriesWithProposalWithin(executor, params.setlistId, proposed, SETLIST_LOCKED);
    return { kind: 'ok' };
  });
}
