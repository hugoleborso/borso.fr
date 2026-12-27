import type { z } from 'zod';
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
  listClosingConflicts,
  type ScoreWriteIntent,
  selectScoreWriteIntent,
  selectLastScoredAt,
  selectWriteOutcome,
  type WriteOutcome,
} from './voting.core';
import type { DatabaseExecutor } from '../database/client';
import { didClaimSongWithin } from '../songs/songs.service';
import { didClaimEverySongWithin } from './setlist-entry.service';
import {
  refuseConflictingChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { removeBreaksSeenWithin } from './setlist-break.repository';
import { removeEntriesSeenWithin } from './setlist-entry.repository';
import { listItemsWithin, writeItemOrderWithin } from './setlist-position.service';
import type { setlistCloseSchema } from './setlists.schema';
import {
  deleteVoteWithin,
  insertProposalWithin,
  listAllVotes,
  listVotesOfMember,
  listVotesOfMemberWithin,
  listVotesOfSetlist,
  listVotesOfSetlistWithin,
  updateVoteSettings,
  upsertVoteWithin,
  type VoteRow,
} from './voting.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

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
  | { kind: 'song-not-found' }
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
    const didWrite = WRITE_BY_INTENT[selectScoreWriteIntent(params.points)];
    if (!(await didWrite(executor, params))) return { kind: 'song-not-found' };
    return { kind: 'ok', budget: verdict.budget };
  });
}

const WRITE_BY_INTENT: Readonly<
  Record<ScoreWriteIntent, (executor: DatabaseExecutor, score: SongScore) => Promise<boolean>>
> = {
  remove: async (executor, { setlistId, memberId, songId }) => {
    await deleteVoteWithin(executor, setlistId, memberId, songId);
    return true;
  },
  store: async (executor, { now, ...vote }) => {
    if (!(await didClaimSongWithin(executor, vote.songId))) return false;
    await upsertVoteWithin(executor, { ...vote, updatedAt: now });
    return true;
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
  | { kind: 'song-not-found' }
  | { kind: 'not-voting' }
  | { kind: 'no-votes' };

interface VoteClose extends Readonly<z.infer<typeof setlistCloseSchema>> {
  readonly setlistId: string;
}

export async function closeVote(params: VoteClose): Promise<CloseOutcome> {
  addWideEventFields({ 'setlist.id': params.setlistId, 'vote.songs_kept': params.songIds.length });
  return await runInOneSetlistTransaction(async (executor): Promise<CloseOutcome> => {
    const setlist = await claimSetlistWithin(executor, params.setlistId);
    if (setlist === null) return { kind: 'setlist-not-found' };
    if (resolveSetlistStatus(setlist.status) !== SETLIST_VOTING) return { kind: 'not-voting' };
    const scored = tally(await listVotesOfSetlistWithin(executor, params.setlistId));
    if (scored.length === 0) return { kind: 'no-votes' };
    if (!(await didClaimEverySongWithin(executor, params.songIds))) {
      return { kind: 'song-not-found' };
    }
    const seenIds = params.itemsSeen?.map(({ id }) => id);
    const removed = {
      entries: await removeEntriesSeenWithin(executor, params.setlistId, seenIds),
      breaks: await removeBreaksSeenWithin(executor, params.setlistId, seenIds),
    };
    refuseConflictingChange(listClosingConflicts(params.itemsSeen, removed));
    const addedSince = await listItemsWithin(executor, params.setlistId);
    const proposed = params.songIds.map((songId, position) => ({
      id: params.entryIds?.[position],
      songId,
      position,
    }));
    await insertProposalWithin(executor, params.setlistId, proposed, SETLIST_LOCKED);
    const keptIds = addedSince.map(({ id }) => id);
    await writeItemOrderWithin(executor, addedSince, keptIds, proposed.length);
    addWideEventFields({ 'vote.items_kept': keptIds.length });
    return { kind: 'ok' };
  });
}
