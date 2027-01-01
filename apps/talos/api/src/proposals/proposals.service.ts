import { type NamedPages, stripMarkdownExtension } from '@domain/markdown-page.core';
import {
  formatCancellationLine,
  formatDecisionLine,
  isDecisionActionable,
  PENDING_PROPOSAL_STATUS,
  type Proposal,
  type ProposalDecision,
} from '@domain/proposal.core';
import {
  type FileEditor,
  listContentDirectory,
  readContentFiles,
} from '../content/content.service';
import { formatParisMinute } from '../helpers/calendar/paris-clock.utils';
import { isMemoryConflict } from '../helpers/errors/error-response.core';
import { TalosError } from '../helpers/errors/talos-error.types';
import {
  attachPageTitles,
  attachPageTitlesToOne,
  readMemoryProposal,
  recordPwaChanges,
} from '../memory/memory-pwa.service';
import { launchProposalRun } from '../routine/routine.service';
import {
  buildProposalPath,
  type CancellationOutcome,
  cancelProposalDecisionFile,
  type DecisionOutcome,
  decideProposalFile,
  isProposalFile,
  selectProposals,
} from './proposals.core';
import { addWideEventFields } from '@borso/shared/observability/wide-event';

const PROPOSALS_DIRECTORY = 'etat/propositions';

type NamedProposal = Proposal & NamedPages;

function readDecidedProposal(outcome: DecisionOutcome): Proposal {
  if (outcome.kind === 'not-found') throw new TalosError('proposal-not-found');
  if (outcome.kind === 'already-decided') throw new TalosError('proposal-already-decided');
  if (outcome.kind === 'option-not-offered') throw new TalosError('proposal-option-not-offered');
  return outcome.proposal;
}

function readReopenedProposal(outcome: CancellationOutcome): Proposal {
  if (outcome.kind === 'not-found') throw new TalosError('proposal-not-found');
  if (outcome.kind === 'not-revocable') throw new TalosError('proposal-not-revocable');
  return outcome.proposal;
}

interface ProposalEdit<Outcome> {
  readonly slug: string;
  readonly editor: FileEditor<Outcome>;
  readonly overtaken: Outcome;
  readonly status: string;
  readonly decisionLine: string;
  readonly now: Date;
}

async function editProposal<Outcome>(edit: ProposalEdit<Outcome>): Promise<Outcome> {
  const memorySlug = stripMarkdownExtension(buildProposalPath(edit.slug));
  const stored = await readMemoryProposal(memorySlug);
  const fileEdit = edit.editor(stored?.markdown ?? null);
  if (stored === null || fileEdit.content === null) return fileEdit.outcome;
  try {
    await recordPwaChanges(
      fileEdit.commitMessage,
      [
        {
          op: 'proposal.status',
          slug: memorySlug,
          status: edit.status,
          decisionLine: edit.decisionLine,
          expectedStatus: stored.status,
        },
      ],
      edit.now,
    );
  } catch (error) {
    if (isMemoryConflict(error)) return edit.overtaken;
    throw error;
  }
  return fileEdit.outcome;
}

// @FollowsBlueprint service-orchestration
export async function listProposals(status: string | undefined): Promise<Proposal[]> {
  const files = (await listContentDirectory(PROPOSALS_DIRECTORY)).filter(isProposalFile);
  const proposals = selectProposals(await readContentFiles(files), status);
  addWideEventFields({ 'proposal.stored': files.length, 'proposal.listed': proposals.length });
  return proposals;
}

export async function listNamedProposals(status: string | undefined): Promise<NamedProposal[]> {
  return await attachPageTitles(await listProposals(status));
}

export async function decideProposal(params: {
  readonly slug: string;
  readonly decision: ProposalDecision;
  readonly option?: string | undefined;
  readonly comment?: string | undefined;
  readonly now: Date;
}): Promise<NamedProposal> {
  addWideEventFields({ 'proposal.decision': params.decision });
  const record = {
    decision: params.decision,
    option: params.option,
    comment: params.comment,
    decidedAt: formatParisMinute(params.now),
  };
  const outcome = await editProposal({
    slug: params.slug,
    editor: (current) => decideProposalFile(params.slug, current, record),
    overtaken: { kind: 'already-decided' },
    status: params.decision,
    decisionLine: formatDecisionLine(record),
    now: params.now,
  });
  addWideEventFields({ 'proposal.outcome': outcome.kind });
  const proposal = readDecidedProposal(outcome);
  const isActionable = isDecisionActionable(params.decision);
  if (isActionable) {
    await launchProposalRun(
      stripMarkdownExtension(buildProposalPath(params.slug)),
      params.now,
      params.option,
    );
  }
  return await attachPageTitlesToOne(proposal);
}

export async function cancelProposalDecision(params: {
  readonly slug: string;
  readonly now: Date;
}): Promise<NamedProposal> {
  addWideEventFields({ 'proposal.decision': 'cancel' });
  const cancelledAt = formatParisMinute(params.now);
  const outcome = await editProposal({
    slug: params.slug,
    editor: (current) => cancelProposalDecisionFile(params.slug, current, cancelledAt),
    overtaken: { kind: 'not-revocable' },
    status: PENDING_PROPOSAL_STATUS,
    decisionLine: formatCancellationLine(cancelledAt),
    now: params.now,
  });
  addWideEventFields({ 'proposal.outcome': outcome.kind });
  return await attachPageTitlesToOne(readReopenedProposal(outcome));
}
