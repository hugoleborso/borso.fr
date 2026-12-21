import type { SeatIndex } from '@domain/game-settings.types';

export const REACTIONS_PER_WINDOW = 3;
export const REACTION_WINDOW_MILLISECONDS = 5000;

export interface ReactionAdmission {
  readonly isAdmitted: boolean;
  readonly sentAt: readonly number[];
}

// @FollowsBlueprint core-decision
export function admitReaction(sentAt: readonly number[], now: number): ReactionAdmission {
  const recent = sentAt.filter((moment) => now - moment < REACTION_WINDOW_MILLISECONDS);
  return recent.length < REACTIONS_PER_WINDOW
    ? { isAdmitted: true, sentAt: [...recent, now] }
    : { isAdmitted: false, sentAt: recent };
}

export function listQuietSenders(
  sentAtBySender: Iterable<readonly [string, readonly number[]]>,
  now: number,
): string[] {
  return [...sentAtBySender]
    .filter(([, sentAt]) => sentAt.every((moment) => now - moment >= REACTION_WINDOW_MILLISECONDS))
    .map(([sender]) => sender);
}

export function nameReactionSender(code: string, seat: SeatIndex | null): string {
  return `${code}:${seat === null ? 'spectator' : String(seat)}`;
}

export function isTargetAtTable(target: SeatIndex | null, seatCount: number): boolean {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a null target compares as 0, below every seat count.
  return target === null || target < seatCount;
}
