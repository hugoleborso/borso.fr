import type { SignedInAccount } from '../auth/auth.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { notifyFollowers } from '../notifications/notifications.service';
import { listMembersOfRelayTeams } from '../registration/team.service';
import { getRunner, getRunnerParticipation, RunnerNotFoundError } from '../runner/runner.service';
import type { RunnerParticipation } from '../runner/runner.types';
import {
  type SelfPunchRefusalReason,
  type SelfPunchTeamMember,
  selectSelfPunchAuthority,
} from './punch.core';
import { PunchRejectedError, registerSelfPunch, type SelfPunchInput } from './punch.service';
import type { LoopPunch } from './punch.types';

// @FollowsBlueprint named-domain-error
export class SelfPunchRefusedError extends Error {
  override readonly name = 'SelfPunchRefusedError';
  constructor(public readonly reason: SelfPunchRefusalReason) {
    super(`self-punch refused: ${reason}`);
  }
}

async function readParticipation(
  editionSlug: string,
  runnerSlug: string,
): Promise<RunnerParticipation> {
  try {
    return await getRunnerParticipation(editionSlug, runnerSlug);
  } catch (error) {
    if (error instanceof RunnerNotFoundError) throw new PunchRejectedError('runner-not-in-race');
    throw error;
  }
}

async function listTeamMembers(teamId: string | null): Promise<readonly SelfPunchTeamMember[]> {
  if (teamId === null) return [];
  return listMembersOfRelayTeams([teamId]);
}

// @FollowsBlueprint service-orchestration
export async function announceLoopFinished(punch: LoopPunch, now: Date): Promise<void> {
  const runner = await getRunner(punch.editionSlug, punch.runnerSlug);
  await notifyFollowers(
    {
      kind: 'loop-finished',
      editionSlug: punch.editionSlug,
      runnerSlug: punch.runnerSlug,
      runnerName: runner.displayName,
      loopIndex: punch.loopIndex,
      finishedAt: punch.finishedAt,
    },
    { occurredAt: punch.finishedAt, now },
  );
}

// @FollowsBlueprint service-orchestration
export async function registerAccountSelfPunch(
  input: SelfPunchInput,
  account: SignedInAccount,
  userAgent: string | null,
  now: Date,
): Promise<LoopPunch> {
  const participation = await readParticipation(input.editionSlug, input.runnerSlug);
  const teamMembers = await listTeamMembers(participation.teamId);
  const authority = selectSelfPunchAuthority(
    account,
    participation,
    teamMembers,
    input.ranBySlotIndex ?? null,
  );
  if (!authority.ok) {
    addWideEventFields({ 'punch.event': 'self_punch_refused', 'punch.refusal': authority.reason });
    throw new SelfPunchRefusedError(authority.reason);
  }
  const punch = await registerSelfPunch(
    input,
    { ranByAccountId: authority.ranByAccountId, recordedByAccountId: account.id, userAgent },
    now,
  );
  await announceLoopFinished(punch, now);
  return punch;
}
