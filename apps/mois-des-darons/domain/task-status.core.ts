import { COMPETITION_STARTS_AT } from './competition-phase.core';
import type { TaskStatus, Vote } from './competition.types';

const VOTE_DURATION_HOURS = 24;
const VOTE_DURATION_MILLISECONDS = VOTE_DURATION_HOURS * 60 * 60 * 1000;
const REFUSALS_THAT_DISCARD = 2;

function listPointsVoted(votes: readonly Vote[]): readonly number[] {
  return votes.flatMap((vote) => (vote.kind === 'points' ? [vote.points] : []));
}

function computeMeanRoundedHalfUp(amounts: readonly number[]): number {
  return Math.round(amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length);
}

function selectClosingTime(firstPointsAt: Date): Date {
  if (firstPointsAt.getTime() < COMPETITION_STARTS_AT.getTime()) return COMPETITION_STARTS_AT;
  return new Date(firstPointsAt.getTime() + VOTE_DURATION_MILLISECONDS);
}

// @FollowsBlueprint core-decision
export function decideTaskStatus(
  votes: readonly Vote[],
  firstPointsAt: Date | null,
  now: Date,
): TaskStatus {
  const pointsVoted = listPointsVoted(votes);
  const refusalCount = votes.length - pointsVoted.length;
  if (refusalCount >= REFUSALS_THAT_DISCARD) return { kind: 'discarded', reason: 'refused' };

  if (firstPointsAt === null) return { kind: 'voting', closesAt: null };
  const closesAt = selectClosingTime(firstPointsAt);
  if (now.getTime() < closesAt.getTime()) return { kind: 'voting', closesAt };

  if (pointsVoted.length === 0) return { kind: 'discarded', reason: 'no-points-vote' };
  return { kind: 'adopted', points: computeMeanRoundedHalfUp(pointsVoted) };
}
