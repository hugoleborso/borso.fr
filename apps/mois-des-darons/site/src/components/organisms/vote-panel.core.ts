import type { Vote } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { readWholeNumber } from '../../lib/whole-number.core';

// @FollowsBlueprint core-form-schema
export function readVotePoints(typed: string): number | null {
  return readWholeNumber(typed, INPUT_BOUNDS.votePoints);
}

export function composeTypedPoints(ownVote: Vote | null): string {
  return ownVote?.kind === 'points' ? String(ownVote.points) : '';
}

interface VoteState {
  readonly ownVote: Vote | null;
  readonly canVote: boolean;
  readonly isChanging: boolean;
}

export function isAskingForVote({ ownVote, canVote, isChanging }: VoteState): boolean {
  return canVote && (ownVote === null || isChanging);
}
