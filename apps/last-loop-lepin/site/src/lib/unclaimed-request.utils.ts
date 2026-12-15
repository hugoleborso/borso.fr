import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';
import { ApiError } from './api-error';
import type { UnclaimedRequestDto } from './race.types';

export interface UnclaimedRequestStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => boolean;
  readonly removeItem: (key: string) => void;
}

export const UNCLAIMED_REQUEST_STORAGE_KEY = 'last-loop-lepin.unclaimed-request';

const unclaimedRequestSchema = z.object({
  requestId: z.string(),
  editionSlug: z.string(),
  kind: z.enum(['solo', 'relay']),
  status: z.enum(['waitlisted', 'holding', 'confirmed', 'expired', 'withdrawn', 'refunded']),
  rank: z.number().nullable(),
  waitlistPosition: z.number().nullable(),
  claimDeadline: z.string(),
  claimToken: z.string(),
});

// @FollowsBlueprint injected-storage-slice
export function readUnclaimedRequest(
  storage: Pick<UnclaimedRequestStorage, 'getItem'>,
  editionSlug: string,
): UnclaimedRequestDto | null {
  const stored = parseStoredRecord(
    storage.getItem(UNCLAIMED_REQUEST_STORAGE_KEY),
    unclaimedRequestSchema,
  );
  if (stored?.editionSlug !== editionSlug) return null;
  return stored;
}

export function keepUnclaimedRequest(
  storage: Pick<UnclaimedRequestStorage, 'setItem'>,
  unclaimedRequest: UnclaimedRequestDto,
): void {
  storage.setItem(UNCLAIMED_REQUEST_STORAGE_KEY, JSON.stringify(unclaimedRequest));
}

export function forgetUnclaimedRequest(storage: Pick<UnclaimedRequestStorage, 'removeItem'>): void {
  storage.removeItem(UNCLAIMED_REQUEST_STORAGE_KEY);
}

export function selectClaimTimeLeftMs(
  unclaimedRequest: UnclaimedRequestDto,
  nowMs: number,
): number {
  return Math.max(0, new Date(unclaimedRequest.claimDeadline).getTime() - nowMs);
}

export function isClaimOpen(unclaimedRequest: UnclaimedRequestDto, nowMs: number): boolean {
  return selectClaimTimeLeftMs(unclaimedRequest, nowMs) > 0;
}

const FINAL_CLAIM_REFUSAL_STATUSES: ReadonlySet<number> = new Set([403, 404, 409]);

export function isClaimRefusedForGood(error: unknown): boolean {
  return error instanceof ApiError && FINAL_CLAIM_REFUSAL_STATUSES.has(error.status);
}
