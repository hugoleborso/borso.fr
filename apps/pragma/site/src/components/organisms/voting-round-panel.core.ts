/** @Feature audience-voting */

import { ApiError } from '../../lib/api.client';
import { formatClockTime } from '../../lib/formatters.utils';
import type { ReadOutcome } from '../../lib/read-outcome.utils';

const VOTE_PATH_PREFIX = '/vote/';
const SHORT_VOTE_PATH = '/vote';
const PERCENT_SCALE = 100;
const NO_ROOM_COUNTED = 0;

export interface RoundHistoryRow {
  readonly id: string;
  readonly openedAt: string;
  readonly isSettled: boolean;
  readonly winningSongId: string | null;
  readonly winningSongTitle: string | null;
}

export type RoundOutcome =
  | { readonly kind: 'running' }
  | { readonly kind: 'blank' }
  | { readonly kind: 'won'; readonly title: string }
  | { readonly kind: 'won-unnamed' };

export interface RoundHistoryLine {
  readonly roundId: string;
  readonly openedAtLabel: string;
  readonly outcome: RoundOutcome;
}

export function buildVoteAddress(origin: string, sessionId: string): string {
  return `${origin}${VOTE_PATH_PREFIX}${sessionId}`;
}

export function buildShortVoteAddress(origin: string): string {
  return `${new URL(origin).host}${SHORT_VOTE_PATH}`;
}

// @FollowsBlueprint core-decision
export function selectRoundOutcome(round: RoundHistoryRow): RoundOutcome {
  if (!round.isSettled) return { kind: 'running' };
  if (round.winningSongId === null) return { kind: 'blank' };
  if (round.winningSongTitle === null) return { kind: 'won-unnamed' };
  return { kind: 'won', title: round.winningSongTitle };
}

// @FollowsBlueprint core-projection
export function selectRoundHistoryLines(
  rounds: readonly RoundHistoryRow[],
  locale: string,
): RoundHistoryLine[] {
  return rounds.map((round) => ({
    roundId: round.id,
    openedAtLabel: formatClockTime(round.openedAt, locale),
    outcome: selectRoundOutcome(round),
  }));
}

export interface ParticipationView {
  readonly ballotCount: number;
  readonly capacity: number | null;
  readonly sharePercent: number | null;
}

// @FollowsBlueprint core-projection
export function selectParticipation(
  ballotCount: number,
  capacity: number | null,
): ParticipationView {
  const roomSize = capacity ?? NO_ROOM_COUNTED;
  if (roomSize <= NO_ROOM_COUNTED) return { ballotCount, capacity: null, sharePercent: null };
  return {
    ballotCount,
    capacity: roomSize,
    sharePercent: Math.round((ballotCount / roomSize) * PERCENT_SCALE),
  };
}

// @FollowsBlueprint core-decision
export function hasAnyRoundOpened(currentRound: object | null, pastRoundCount: number): boolean {
  return currentRound !== null || pastRoundCount > 0;
}

const ROUND_ALREADY_OPEN_STATUS = 409;

export function isRoundAlreadyOpen(error: unknown): boolean {
  return error instanceof ApiError && error.status === ROUND_ALREADY_OPEN_STATUS;
}

export type VotePart = 'vote' | 'standing' | 'rounds';

// @FollowsBlueprint core-decision
export function isVotePartReachable(part: VotePart, isOnline: boolean): boolean {
  return isOnline || part === 'vote';
}

export interface VotingRoundPanelFacts<Round> {
  readonly isOnline: boolean;
  readonly part: VotePart;
  readonly round: Round | null;
  readonly pastRoundCount: number;
  readonly outcome: ReadOutcome;
  readonly isOpening: boolean;
}

export interface VotingRoundPanelView<Round> {
  readonly runningRound: Round | null;
  readonly isOpenDisabled: boolean;
  readonly areTabsShown: boolean;
  readonly isParticipationShown: boolean;
  readonly isPartReachable: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeVotingRoundPanel<Round extends { readonly isOpen: boolean }>(
  facts: VotingRoundPanelFacts<Round>,
): VotingRoundPanelView<Round> {
  const { isOnline, part, round, outcome } = facts;
  const runningRound = isOnline && round?.isOpen === true ? round : null;
  const areTabsShown = hasAnyRoundOpened(round, facts.pastRoundCount);
  return {
    runningRound,
    isOpenDisabled: runningRound !== null || facts.isOpening,
    areTabsShown,
    isParticipationShown: isOnline && areTabsShown && outcome === 'read',
    isPartReachable: isVotePartReachable(part, isOnline),
  };
}
