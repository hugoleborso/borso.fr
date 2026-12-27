import { randomBytes } from 'node:crypto';
import { findSessionById } from '../sessions/sessions.service';
import {
  appendSongToClaimedSetlistWithin,
  didClaimSetlistWithin,
  findOrCreateAudienceChoiceSetlist,
  getManualSetlistSongIdsOfSession,
  runInOneSetlistTransaction,
} from '../setlists/setlists.service';
import type { ExternalSongHit } from '../songs/deezer.core';
import {
  getSongs,
  resolveCatalogueSongForTrack,
  searchAudienceSongs,
  type SongRow,
} from '../songs/songs.service';
import {
  hasClaimedRoundForSettlement,
  deleteVoteUnlessSettled,
  findConcertWithOpenRound,
  findLatestRoundOfConcert,
  findOpenRoundOfConcert,
  findOpenRoundOfConcertWithin,
  findRoundById,
  insertRoundWithin,
  insertSuggestion,
  recordVoteUnlessSettled,
  listRoundsOfConcert,
  listSuggestedSongIdsOfConcert,
  listVotesOfRound,
  lockRoundAndListItsVotesWithin,
  listWinningSongIdsOfConcert,
  type AudienceVoteRow,
  type VotingRoundRow,
} from './audience.repository';
import {
  type ConcertVoteState,
  refuse,
  type Refused,
  type RoundHistoryView,
  type RoundView,
} from './audience.types';
import { BALLOT_TOKEN_BYTES, mintBallotToken } from './ballot-token.utils';
import { buildPoolEntries, type PoolCandidateSong, selectPool, tallyVotes } from './pool.core';
import {
  isRoundOpen,
  projectRound,
  projectRoundHistory,
  selectRoundClosesAt,
  selectSettlementWrite,
  settleRound,
} from './round.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const CONCERT_SESSION_KIND = 'concert';
const NO_OWN_VOTES: readonly string[] = [];

export function mintBallot(): string {
  return mintBallotToken(randomBytes(BALLOT_TOKEN_BYTES));
}

function toPoolCandidate(song: SongRow): PoolCandidateSong {
  return { id: song.id, title: song.title, artist: song.artist, status: song.status };
}

interface ConcertPool {
  readonly songs: readonly PoolCandidateSong[];
  readonly suggestedSongIds: readonly string[];
}

async function readConcertPool(sessionId: string): Promise<ConcertPool> {
  const [catalogSongs, manualSetlistSongIds, suggestedSongIds, previousWinnerSongIds] =
    await Promise.all([
      getSongs(),
      getManualSetlistSongIdsOfSession(sessionId),
      listSuggestedSongIdsOfConcert(sessionId),
      listWinningSongIdsOfConcert(sessionId),
    ]);
  const songs = selectPool({
    catalogSongs: catalogSongs.map((song) => toPoolCandidate(song)),
    manualSetlistSongIds,
    suggestedSongIds,
    previousWinnerSongIds,
  });
  return { songs, suggestedSongIds };
}

export interface OpenRoundParams {
  readonly sessionId: string;
  readonly now: Date;
}

export type OpenRoundOutcome = { kind: 'ok'; round: RoundView } | Refused;

// @FollowsBlueprint service-orchestration
export async function openRound(params: OpenRoundParams): Promise<OpenRoundOutcome> {
  addWideEventFields({ 'concert.id': params.sessionId });
  const session = await findSessionById(params.sessionId);
  if (session === null) return refuse('not-a-concert');
  if (session.kind !== CONCERT_SESSION_KIND) return refuse('not-a-concert');
  const running = await findOpenRoundOfConcert(params.sessionId, params.now);
  if (running !== null) return refuse('round-already-open');
  const setlist = await findOrCreateAudienceChoiceSetlist(params.sessionId);
  if (setlist === null) return refuse('not-a-concert');
  return await runInOneSetlistTransaction(async (executor): Promise<OpenRoundOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlist.id);
    if (!isSetlistClaimed) return refuse('not-a-concert');
    const runningNow = await findOpenRoundOfConcertWithin(executor, params.sessionId, params.now);
    if (runningNow !== null) return refuse('round-already-open');
    const round = await insertRoundWithin(executor, {
      sessionId: params.sessionId,
      openedAt: params.now,
      closesAt: selectRoundClosesAt(params.now),
    });
    addWideEventFields({ 'audience.round_id': round.id });
    return { kind: 'ok', round: projectRound(round, params.now) };
  });
}

export interface RoundHistoryParams {
  readonly sessionId: string;
  readonly now: Date;
}

// @FollowsBlueprint service-read-model
export async function getRoundHistory(params: RoundHistoryParams): Promise<RoundHistoryView[]> {
  addWideEventFields({ 'concert.id': params.sessionId });
  const rounds = await listRoundsOfConcert(params.sessionId);
  const titleBySongId = new Map<string | null, string>(
    (await getSongs()).map((song) => [song.id, song.title]),
  );
  return projectRoundHistory(rounds, titleBySongId, params.now);
}

export async function findLiveConcert(now: Date): Promise<string | null> {
  return await findConcertWithOpenRound(now);
}

async function settleIfDue(round: VotingRoundRow, now: Date): Promise<void> {
  const settlement = settleRound({ round, votes: await listVotesOfRound(round.id), now });
  if (!selectSettlementWrite(settlement).shouldClaimTheRound) return;
  const setlist = await findOrCreateAudienceChoiceSetlist(round.sessionId);
  if (setlist === null) return;
  await runInOneSetlistTransaction(async (executor) => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlist.id);
    if (!isSetlistClaimed) return;
    const votes = await lockRoundAndListItsVotesWithin(executor, round.id);
    const { winningSongId } = selectSettlementWrite(settleRound({ round, votes, now }));
    const hasClaimedTheRound = await hasClaimedRoundForSettlement(
      executor,
      round.id,
      now,
      winningSongId,
    );
    if (!hasClaimedTheRound) return;
    addWideEventFields({
      'audience.settled_round_id': round.id,
      'audience.winning_song_id': winningSongId,
    });
    if (winningSongId === null) return;
    await appendSongToClaimedSetlistWithin(executor, setlist.id, winningSongId);
  });
}

function selectOwnVotes(
  votes: readonly AudienceVoteRow[],
  ballotToken: string | null,
): readonly string[] {
  if (ballotToken === null) return NO_OWN_VOTES;
  return votes.filter((vote) => vote.ballotToken === ballotToken).map((vote) => vote.songId);
}

function countBallots(votes: readonly AudienceVoteRow[]): number {
  return new Set(votes.map((vote) => vote.ballotToken)).size;
}

export interface ReadConcertStateParams {
  readonly sessionId: string;
  readonly ballotToken: string | null;
  readonly now: Date;
}

// @FollowsBlueprint service-orchestration
export async function readConcertState(
  params: ReadConcertStateParams,
): Promise<ConcertVoteState | null> {
  addWideEventFields({
    'concert.id': params.sessionId,
    'audience.has_ballot': params.ballotToken !== null,
  });
  const session = await findSessionById(params.sessionId);
  if (session === null) return null;
  if (session.kind !== CONCERT_SESSION_KIND) return null;
  const lastKnownRound = await findLatestRoundOfConcert(params.sessionId);
  if (lastKnownRound !== null) await settleIfDue(lastKnownRound, params.now);
  const round = await reReadRound(lastKnownRound);
  const pool = await readConcertPool(params.sessionId);
  const votes = await readVotesOfRound(round);
  const ballotCount = countBallots(votes);
  addWideEventFields({
    'audience.round_id': round?.id,
    'audience.pool_songs': pool.songs.length,
    'audience.votes': votes.length,
    'audience.ballots': ballotCount,
  });
  return {
    round: projectRoundOrNothing(round, params.now),
    pool: buildPoolEntries(pool.songs, tallyVotes(votes), pool.suggestedSongIds),
    ownVotes: selectOwnVotes(votes, params.ballotToken),
    ballotCount,
    capacity: session.capacity,
  };
}

async function reReadRound(round: VotingRoundRow | null): Promise<VotingRoundRow | null> {
  if (round === null) return null;
  return await findRoundById(round.id);
}

async function readVotesOfRound(round: VotingRoundRow | null): Promise<AudienceVoteRow[]> {
  if (round === null) return [];
  return await listVotesOfRound(round.id);
}

function projectRoundOrNothing(round: VotingRoundRow | null, now: Date): RoundView | null {
  if (round === null) return null;
  return projectRound(round, now);
}

type OpenRoundRead = { kind: 'ok'; round: VotingRoundRow } | Refused;

async function readOpenRound(roundId: string, now: Date): Promise<OpenRoundRead> {
  const round = await findRoundById(roundId);
  if (round === null || !isRoundOpen(round, now)) return refuse('round-closed');
  return { kind: 'ok', round };
}

async function readConcertRunningARound(sessionId: string, now: Date): Promise<OpenRoundRead> {
  const session = await findSessionById(sessionId);
  if (session === null) return refuse('not-a-concert');
  if (session.kind !== CONCERT_SESSION_KIND) return refuse('not-a-concert');
  const running = await findOpenRoundOfConcert(sessionId, now);
  if (running === null) return refuse('round-closed');
  return { kind: 'ok', round: running };
}

export interface CastVoteParams {
  readonly roundId: string;
  readonly ballotToken: string;
  readonly songId: string;
  readonly now: Date;
}

export type VoteOutcome = { kind: 'ok' } | Refused;

// @FollowsBlueprint service-orchestration
export async function castVote(params: CastVoteParams): Promise<VoteOutcome> {
  addWideEventFields({ 'audience.round_id': params.roundId, 'song.id': params.songId });
  const read = await readOpenRound(params.roundId, params.now);
  if (read.kind === 'refused') return read;
  const pool = await readConcertPool(read.round.sessionId);
  const isSongInPool = pool.songs.some((song) => song.id === params.songId);
  if (!isSongInPool) return refuse('song-not-in-pool');
  const write = await recordVoteUnlessSettled({
    roundId: params.roundId,
    ballotToken: params.ballotToken,
    songId: params.songId,
    castAt: params.now,
  });
  if (write === 'round-settled') return refuse('round-closed');
  if (write === 'already-present') return refuse('duplicate-vote');
  return { kind: 'ok' };
}

export interface RetractVoteParams {
  readonly roundId: string;
  readonly ballotToken: string;
  readonly songId: string;
  readonly now: Date;
}

export async function retractVote(params: RetractVoteParams): Promise<VoteOutcome> {
  addWideEventFields({ 'audience.round_id': params.roundId, 'song.id': params.songId });
  const read = await readOpenRound(params.roundId, params.now);
  if (read.kind === 'refused') return read;
  const write = await deleteVoteUnlessSettled(params.roundId, params.ballotToken, params.songId);
  if (write === 'round-settled') return refuse('round-closed');
  return { kind: 'ok' };
}

export interface SearchForSuggestionParams {
  readonly query: string;
  readonly now: Date;
}

export type SuggestionSearchOutcome = { kind: 'ok'; hits: ExternalSongHit[] } | Refused;

export async function searchForSuggestion(
  params: SearchForSuggestionParams,
): Promise<SuggestionSearchOutcome> {
  const outcome = await searchAudienceSongs(params.query);
  if (outcome.kind === 'unavailable') return refuse('external-search-unavailable');
  addWideEventFields({ 'audience.search_hits': outcome.hits.length });
  return { kind: 'ok', hits: outcome.hits };
}

export interface AcceptSuggestionParams {
  readonly sessionId: string;
  readonly ballotToken: string;
  readonly trackId: string;
  readonly now: Date;
}

export type SuggestionOutcome = { kind: 'ok'; song: SongRow } | Refused;

// @FollowsBlueprint service-orchestration
export async function acceptSuggestion(params: AcceptSuggestionParams): Promise<SuggestionOutcome> {
  addWideEventFields({
    'concert.id': params.sessionId,
    'audience.deezer_track_id': params.trackId,
  });
  const gate = await readConcertRunningARound(params.sessionId, params.now);
  if (gate.kind === 'refused') return gate;
  const manualSetlistSongIds = await getManualSetlistSongIdsOfSession(params.sessionId);
  const resolution = await resolveCatalogueSongForTrack(params.trackId);
  if (resolution.kind === 'unavailable') return refuse('external-search-unavailable');
  if (resolution.kind === 'unknown') return refuse('unknown-suggestion');
  const isAlreadyPlannedTonight = manualSetlistSongIds.includes(resolution.song.id);
  if (isAlreadyPlannedTonight) return refuse('song-already-planned');
  await insertSuggestion({
    sessionId: params.sessionId,
    songId: resolution.song.id,
    ballotToken: params.ballotToken,
    suggestedAt: params.now,
  });
  addWideEventFields({ 'song.id': resolution.song.id });
  return { kind: 'ok', song: resolution.song };
}
