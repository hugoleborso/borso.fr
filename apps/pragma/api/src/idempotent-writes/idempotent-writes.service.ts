import type { DatabaseExecutor } from '../database/client';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  isFinalAnswer,
  judgeStoredWrite,
  selectOldestKeptMoment,
  type WriteAnswer,
  type WriteClaim,
} from './idempotent-writes.core';
import {
  deleteWritesClaimedBefore,
  deleteWritesOfMemberWithin,
  didClaimWrite,
  didTakeOverClaim,
  findStoredWrite,
  releaseClaim,
  storeAnswer,
} from './idempotent-writes.repository';

export type ClaimOutcome =
  | { readonly kind: 'claimed' }
  | { readonly kind: 'answered'; readonly answer: WriteAnswer }
  | { readonly kind: 'in-progress' }
  | { readonly kind: 'key-reused' };

const ANSWER_NOT_STORED = 'idempotent_write_answer_not_stored';

async function judgeClaim(claim: WriteClaim): Promise<ClaimOutcome> {
  if (await didClaimWrite(claim)) return { kind: 'claimed' };
  const stored = await findStoredWrite(claim.key);
  if (stored === null) return { kind: 'in-progress' };
  const verdict = judgeStoredWrite(stored, claim);
  if (verdict.kind !== 'abandoned') return verdict;
  const isTakenOver = await didTakeOverClaim(stored, claim.createdAt);
  return { kind: isTakenOver ? 'claimed' : 'in-progress' };
}

// @FollowsBlueprint service-orchestration
export async function claimWrite(claim: WriteClaim): Promise<ClaimOutcome> {
  const outcome = await judgeClaim(claim);
  addWideEventFields({ 'idempotent_write.outcome': outcome.kind });
  return outcome;
}

export async function settleWrite(
  claim: WriteClaim,
  answer: WriteAnswer,
  now: Date,
): Promise<void> {
  const isFinal = isFinalAnswer(answer.status);
  try {
    if (isFinal) await storeAnswer(claim, answer, now);
    else await releaseClaim(claim);
  } catch {
    reportTaggedFailure({ name: ANSWER_NOT_STORED, tags: { status: String(answer.status) } });
  }
}

export async function forgetOldWrites(now: Date): Promise<void> {
  await deleteWritesClaimedBefore(selectOldestKeptMoment(now));
}

export async function deleteWritesOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteWritesOfMemberWithin(executor, memberId);
}
