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

// @FollowsBlueprint core-decision
export function decideTaskStatus(votes: readonly Vote[], submittedAt: Date, now: Date): TaskStatus {
  const pointsVoted = listPointsVoted(votes);
  const refusalCount = votes.length - pointsVoted.length;
  if (refusalCount >= REFUSALS_THAT_DISCARD) return { kind: 'discarded', reason: 'refused' };

  const closesAt = new Date(submittedAt.getTime() + VOTE_DURATION_MILLISECONDS);
  if (now.getTime() < closesAt.getTime()) return { kind: 'voting', closesAt };

  if (pointsVoted.length === 0) return { kind: 'discarded', reason: 'no-points-vote' };
  return { kind: 'adopted', points: computeMeanRoundedHalfUp(pointsVoted) };
}
