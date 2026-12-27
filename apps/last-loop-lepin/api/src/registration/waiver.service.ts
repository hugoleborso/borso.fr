import { createHash } from 'node:crypto';
import { runInKeptEdition } from '../edition/edition.service';
import { refuseRegistration } from './registration-facts.service';
import { findParticipantClaim, upsertWaiverAcceptance } from './registration.repository';
import type { WaiverStatus } from './registration.types';
import { CURRENT_WAIVER_VERSION, findWaiverText, type WaiverText } from './waiver-text.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

function computeSha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export interface CurrentWaiver extends WaiverText {
  readonly sha256: string;
}

export function getCurrentWaiver(): CurrentWaiver {
  const waiver = findWaiverText(CURRENT_WAIVER_VERSION);
  if (waiver === null) throw new Error(`waiver ${CURRENT_WAIVER_VERSION} missing`);
  return { ...waiver, sha256: computeSha256(waiver.text) };
}

// @FollowsBlueprint service-orchestration
export async function acceptWaiver(
  accountId: string,
  editionSlug: string,
  textVersion: string,
  now: Date,
): Promise<WaiverStatus> {
  if ((await findParticipantClaim(editionSlug, accountId)) === null) {
    throw refuseRegistration('not-registered');
  }
  addWideEventFields({ 'edition.slug': editionSlug });
  const waiver = findWaiverText(textVersion);
  if (waiver === null) throw refuseRegistration('waiver-version-unknown');
  addWideEventFields({ 'waiver.version': waiver.version });
  await runInKeptEdition(editionSlug, async (edition) =>
    upsertWaiverAcceptance(edition, {
      editionSlug,
      accountId,
      textVersion,
      textSha256: computeSha256(waiver.text),
      acceptedAt: now,
    }),
  );
  return {
    currentVersion: CURRENT_WAIVER_VERSION,
    acceptedVersion: textVersion,
    acceptedAt: now.toISOString(),
  };
}
