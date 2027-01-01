import { parseStoredList } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';
import { ApiError } from './api-error';
import { listPresent } from './optional.utils';

export interface UnclaimedRequestStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => boolean;
}

export const UNCLAIMED_REQUESTS_STORAGE_KEY = 'last-loop-lepin.unclaimed-requests';

const unclaimedRequestSchema = z.object({
  requestId: z.string(),
  editionSlug: z.string(),
  kind: z.enum(['solo', 'relay']),
  status: z.enum(['waitlisted', 'holding', 'confirmed', 'expired', 'withdrawn', 'refunded']),
  rank: z.number().nullable(),
  waitlistPosition: z.number().nullable(),
  claimDeadline: z.string().nullable(),
  claimToken: z.string(),
});

export type UnclaimedRequestDto = z.infer<typeof unclaimedRequestSchema>;

function readEveryUnclaimedRequest(
  storage: Pick<UnclaimedRequestStorage, 'getItem'>,
): readonly UnclaimedRequestDto[] {
  return parseStoredList(storage.getItem(UNCLAIMED_REQUESTS_STORAGE_KEY), unclaimedRequestSchema);
}

function writeUnclaimedRequests(
  storage: Pick<UnclaimedRequestStorage, 'setItem'>,
  unclaimedRequests: readonly UnclaimedRequestDto[],
): void {
  storage.setItem(UNCLAIMED_REQUESTS_STORAGE_KEY, JSON.stringify(unclaimedRequests));
}

// @FollowsBlueprint injected-storage-slice
export function readUnclaimedRequests(
  storage: Pick<UnclaimedRequestStorage, 'getItem'>,
  editionSlug: string,
): readonly UnclaimedRequestDto[] {
  return readEveryUnclaimedRequest(storage).filter((stored) => stored.editionSlug === editionSlug);
}

export function keepUnclaimedRequest(
  storage: Pick<UnclaimedRequestStorage, 'getItem' | 'setItem'>,
  unclaimedRequest: UnclaimedRequestDto,
): void {
  writeUnclaimedRequests(storage, [
    ...readEveryUnclaimedRequest(storage).filter(
      (stored) => stored.requestId !== unclaimedRequest.requestId,
    ),
    unclaimedRequest,
  ]);
}

export function replaceLookedUpRequests(
  storage: Pick<UnclaimedRequestStorage, 'getItem' | 'setItem'>,
  sentRequestIds: readonly string[],
  liveRequests: readonly UnclaimedRequestDto[],
): void {
  const sent = new Set(sentRequestIds);
  const answered = new Map(liveRequests.map((live) => [live.requestId, live]));
  writeUnclaimedRequests(
    storage,
    readEveryUnclaimedRequest(storage).flatMap((stored) => {
      if (!sent.has(stored.requestId)) return [stored];
      return listPresent(answered.get(stored.requestId));
    }),
  );
}

export function forgetUnclaimedRequest(
  storage: Pick<UnclaimedRequestStorage, 'getItem' | 'setItem'>,
  requestId: string,
): void {
  writeUnclaimedRequests(
    storage,
    readEveryUnclaimedRequest(storage).filter((stored) => stored.requestId !== requestId),
  );
}

export function selectClaimTimeLeftMs(
  unclaimedRequest: UnclaimedRequestDto,
  nowMs: number,
): number {
  if (unclaimedRequest.claimDeadline === null) return 0;
  return Math.max(0, new Date(unclaimedRequest.claimDeadline).getTime() - nowMs);
}

export function isClaimOpen(unclaimedRequest: UnclaimedRequestDto, nowMs: number): boolean {
  return selectClaimTimeLeftMs(unclaimedRequest, nowMs) > 0;
}

export function isClaimable(unclaimedRequest: UnclaimedRequestDto, nowMs: number): boolean {
  return unclaimedRequest.status !== 'withdrawn' && isClaimOpen(unclaimedRequest, nowMs);
}

export type ShownClaimStatus = UnclaimedRequestDto['status'];

// @FollowsBlueprint core-view-intent
export function selectShownClaimStatus(
  unclaimedRequest: UnclaimedRequestDto,
  nowMs: number,
): ShownClaimStatus {
  if (unclaimedRequest.status === 'withdrawn' || isClaimOpen(unclaimedRequest, nowMs)) {
    return unclaimedRequest.status;
  }
  return 'expired';
}

const FINAL_CLAIM_REFUSAL_STATUSES: ReadonlySet<number> = new Set([403, 404, 409]);

export function isClaimRefusedForGood(error: unknown): boolean {
  return error instanceof ApiError && FINAL_CLAIM_REFUSAL_STATUSES.has(error.status);
}

export interface ClaimOutcome<Answer> {
  readonly answer: Answer | null;
  readonly refusal: unknown;
}

export class NothingToClaimError extends Error {
  override readonly name = 'NothingToClaimError';
}

function toError(refusal: unknown): Error {
  return refusal instanceof Error ? refusal : new NothingToClaimError('no click to claim');
}

export function selectClaimAnswer<Answer>(outcomes: readonly ClaimOutcome<Answer>[]): Answer {
  const lastAnswered = [...outcomes].reverse().find((outcome) => outcome.answer !== null);
  if (lastAnswered?.answer != null) return lastAnswered.answer;
  throw toError(outcomes.at(0)?.refusal);
}
