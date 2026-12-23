import { listContentDirectory, readContentFiles } from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { TalosError } from '../helpers/errors/talos-error.types';
import { hasMemoryCommitment, recordPwaChanges } from '../memory/memory-pwa.service';
import { type Commitment, isCommitmentFile, selectOpenCommitments } from './commitments.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const COMMITMENTS_DIRECTORY = 'engagements';
const DELETE_SUMMARY_PREFIX = 'pwa : engagement supprimé';

// @FollowsBlueprint service-read-model
export async function listOpenCommitments(now: Date): Promise<Commitment[]> {
  const files = (await listContentDirectory(COMMITMENTS_DIRECTORY)).filter(isCommitmentFile);
  const commitments = selectOpenCommitments(await readContentFiles(files), formatParisDate(now));
  addWideEventFields({ 'commitment.stored': files.length, 'commitment.open': commitments.length });
  return commitments;
}

export async function deleteCommitment(path: string, now: Date): Promise<void> {
  addWideEventFields({ 'commitment.action': 'delete' });
  if (!(await hasMemoryCommitment(path))) throw new TalosError('commitment-not-found');
  await recordPwaChanges(
    `${DELETE_SUMMARY_PREFIX} ${path}`,
    [{ op: 'commitment.delete', slug: path }],
    now,
  );
}
