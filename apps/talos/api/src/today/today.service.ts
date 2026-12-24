import { isLearning, isProposalPending } from '@domain/proposal.core';
import { type CommitmentCounts, countCommitments } from '../commitments/commitments.core';
import { listOpenCommitments } from '../commitments/commitments.service';
import { readContentFile } from '../content/content.service';
import { countReadyDrafts } from '../drafts/drafts.core';
import { listDrafts } from '../drafts/drafts.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { listProposals } from '../proposals/proposals.service';
import { type LastRuns, parseLastRuns } from './last-runs.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const LAST_RUNS_PATH = 'etat/dernier-scan.json';

export interface Today {
  readonly pendingProposalCount: number;
  readonly pendingLearningCount: number;
  readonly commitmentCounts: CommitmentCounts;
  readonly readyDraftCount: number;
  readonly lastRuns: LastRuns | null;
}

// @FollowsBlueprint service-read-model
export async function readToday(now: Date): Promise<Today> {
  const date = formatParisDate(now);
  const [proposals, commitments, lastRuns, drafts] = await Promise.all([
    listProposals(undefined),
    listOpenCommitments(now),
    readContentFile(LAST_RUNS_PATH),
    listDrafts(),
  ]);
  const pending = proposals.filter((proposal) => isProposalPending(proposal, date));
  addWideEventFields({
    'today.pending_proposals': pending.length,
    'today.open_commitments': commitments.length,
    'today.drafts': drafts.length,
    'today.has_last_runs': lastRuns !== null,
  });
  return {
    pendingProposalCount: pending.filter((proposal) => !isLearning(proposal)).length,
    pendingLearningCount: pending.filter(isLearning).length,
    commitmentCounts: countCommitments(commitments),
    readyDraftCount: countReadyDrafts(drafts),
    lastRuns: lastRuns === null ? null : parseLastRuns(lastRuns),
  };
}
