import { randomBytes } from 'node:crypto';
import {
  buildPaymentReference,
  PAYMENT_REFERENCE_CODE_LENGTH,
} from '@domain/payment-reference.core';
import type { DatabaseExecutor } from '../database/client';
import type { KeptEdition } from '../edition/edition.service';
import { selectKeptReference } from './shotgun-claim.core';
import {
  didClaimPaymentReference,
  hasParticipantClaimOnForUpdate,
  movePaymentReferenceWithin,
} from './shotgun-claim.repository';
import type { HeldPlace } from './registration.types';
import { addWideEventFields, countInWideEvent } from '../helpers/observability/wide-event.adapter';

const PAYMENT_REFERENCE_ATTEMPTS = 8;

// @FollowsBlueprint named-domain-error
class PaymentReferenceTakenError extends Error {
  override readonly name = 'PaymentReferenceTakenError';
}

async function claimPaymentReferenceWithin(
  edition: KeptEdition,
  reference: string,
  requestId: string,
): Promise<void> {
  if (!(await didClaimPaymentReference(edition, reference, requestId))) {
    throw new PaymentReferenceTakenError(reference);
  }
}

function drawPaymentReference(): string {
  return buildPaymentReference([...randomBytes(PAYMENT_REFERENCE_CODE_LENGTH)]);
}

// @FollowsBlueprint service-orchestration
export async function withFreshPaymentReference<Result>(
  writeUnderReference: (reference: string) => Promise<Result>,
): Promise<Result> {
  for (let attempt = 1; attempt < PAYMENT_REFERENCE_ATTEMPTS; attempt += 1) {
    try {
      return await writeUnderReference(drawPaymentReference());
    } catch (error) {
      if (!(error instanceof PaymentReferenceTakenError)) throw error;
      countInWideEvent('registration.reference_retries', 1);
    }
  }
  return writeUnderReference(drawPaymentReference());
}

interface ReferenceChoice {
  readonly accountId: string;
  readonly formerPlace: HeldPlace | null;
  readonly drawnReference: string;
  readonly requestId: string;
}

async function isPlaceShared(
  executor: DatabaseExecutor,
  formerPlace: HeldPlace | null,
): Promise<boolean> {
  return (
    formerPlace !== null && (await hasParticipantClaimOnForUpdate(executor, formerPlace.request.id))
  );
}

// @FollowsBlueprint service-orchestration
export async function settleReferenceWithin(
  edition: KeptEdition,
  choice: ReferenceChoice,
): Promise<string> {
  const isFormerShared = await isPlaceShared(edition.executor, choice.formerPlace);
  const kept = selectKeptReference(
    choice.formerPlace?.request ?? null,
    choice.accountId,
    isFormerShared,
  );
  addWideEventFields({ 'registration.is_reference_kept': kept !== null });
  if (kept === null) {
    await claimPaymentReferenceWithin(edition, choice.drawnReference, choice.requestId);
    return choice.drawnReference;
  }
  await movePaymentReferenceWithin(edition, kept, choice.requestId);
  return kept;
}
