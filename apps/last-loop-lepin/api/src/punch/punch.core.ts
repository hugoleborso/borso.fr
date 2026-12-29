import { canSelfPunch } from '@domain/self-punch-authority.core';
import { selectPunchLoopIndex } from '@domain/punch-loop.core';
import { hourlyTopOfLoopMs, loopIndexAt } from '@domain/race-clock.core';
import type { RaceEdition } from '../edition/edition.types';

export type PunchTimingRejectReason = 'race-not-started' | 'race-finished';

export type PunchRejectReason =
  | PunchTimingRejectReason
  | 'already-punched-this-loop'
  | 'already-out'
  | 'runner-not-in-race';

export type PunchValidation =
  | { readonly ok: true; readonly loopIndex: number }
  | { readonly ok: false; readonly reason: PunchTimingRejectReason };

/**
 * @Blueprint core-decision
 * @BlueprintName Core Decision Function
 * @BlueprintUsage Use for every business rule that can be decided from values alone. Take the data and `now` as arguments, return a decision, touch nothing else.
 * @BlueprintDescription Decides whether the race window is open and which loop a punch made at an explicit `now` belongs to. It deliberately does not decide whether the runner already holds a punch for that loop: an answer computed from rows read earlier is stale by the time it is written, so that rule lives in the primary key of `loop_punch_claims`. Pure, so its test calls it with values and asserts on values, and it carries the full coverage gate and the zero-survivor mutation gate.
 */
export function validatePunchTiming(edition: RaceEdition, now: Date): PunchValidation {
  if (now.getTime() < edition.startsAt.getTime()) {
    return { ok: false, reason: 'race-not-started' };
  }
  if (now.getTime() > edition.endsAt.getTime()) {
    return { ok: false, reason: 'race-finished' };
  }
  return { ok: true, loopIndex: selectPunchLoopIndex(edition, now.getTime()) };
}

export type CatchupTiming =
  | { readonly ok: true; readonly finishedAt: Date }
  | { readonly ok: false; readonly reason: 'race-not-started' };

const ONE_MILLISECOND = 1;

// @FollowsBlueprint core-decision
export function decideCatchupTiming(
  edition: RaceEdition,
  loopIndex: number,
  now: Date,
): CatchupTiming {
  if (loopIndex > loopIndexAt(edition, now)) return { ok: false, reason: 'race-not-started' };
  return {
    ok: true,
    finishedAt: new Date(hourlyTopOfLoopMs(edition, loopIndex + 1) - ONE_MILLISECOND),
  };
}

export type SelfPunchRefusalReason = 'not-your-bib' | 'ran-by-required' | 'ran-by-not-in-team';

export interface SelfPunchAccount {
  readonly id: string;
  readonly isOrganiser: boolean;
}

export interface SelfPunchRunner {
  readonly accountId: string | null;
  readonly teamId: string | null;
}

export interface SelfPunchTeamMember {
  readonly slotIndex: number;
  readonly accountId: string;
}

export type SelfPunchAuthority =
  | { readonly ok: true; readonly ranByAccountId: string | null }
  | { readonly ok: false; readonly reason: SelfPunchRefusalReason };

function selectRelayRunner(
  teamMembers: readonly SelfPunchTeamMember[],
  ranBySlotIndex: number | null,
  isOrganiser: boolean,
): SelfPunchAuthority {
  if (ranBySlotIndex === null) {
    return isOrganiser
      ? { ok: true, ranByAccountId: null }
      : { ok: false, reason: 'ran-by-required' };
  }
  const runner = teamMembers.find((member) => member.slotIndex === ranBySlotIndex);
  if (runner === undefined) return { ok: false, reason: 'ran-by-not-in-team' };
  return { ok: true, ranByAccountId: runner.accountId };
}

// @FollowsBlueprint core-decision
export function selectSelfPunchAuthority(
  account: SelfPunchAccount,
  runner: SelfPunchRunner,
  teamMembers: readonly SelfPunchTeamMember[],
  ranBySlotIndex: number | null,
): SelfPunchAuthority {
  const bibHolderIds =
    runner.teamId === null ? [runner.accountId] : teamMembers.map((member) => member.accountId);
  if (!canSelfPunch({ isOrganiser: account.isOrganiser, ownKey: account.id }, bibHolderIds)) {
    return { ok: false, reason: 'not-your-bib' };
  }
  if (runner.teamId === null) return { ok: true, ranByAccountId: null };
  return selectRelayRunner(teamMembers, ranBySlotIndex, account.isOrganiser);
}
