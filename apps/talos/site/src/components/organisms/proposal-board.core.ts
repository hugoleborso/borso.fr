import {
  isLearning,
  isProposalExpired,
  isProposalPending,
  PROPOSAL_DECISIONS,
  type ProposalDecision,
} from '@domain/proposal.core';
import type { ParseKeys } from 'i18next';
import type { ChipTone } from '../atoms/chip.variants';
import type { IconName } from '../atoms/Icon';
import { convertWikilinksToMarkdown } from '../../lib/wikilinks.core';

export interface ProposalShape {
  readonly slug: string;
  readonly status: string;
  readonly priority: string;
  readonly category: string;
  readonly createdOn: string;
  readonly expiresOn?: string;
}

const EXPIRED_STATUS = 'expiree';
const PRIORITY_RANK: Readonly<Record<string, number>> = { haute: 0, normale: 1, basse: 2 };
const UNKNOWN_PRIORITY_RANK = 1;

function rankPriority(priority: string): number {
  return PRIORITY_RANK[priority] ?? UNKNOWN_PRIORITY_RANK;
}

function compareNewestFirst(left: ProposalShape, right: ProposalShape): number {
  return right.createdOn.localeCompare(left.createdOn);
}

function comparePending(left: ProposalShape, right: ProposalShape): number {
  return (
    rankPriority(left.priority) - rankPriority(right.priority) || compareNewestFirst(left, right)
  );
}

// @FollowsBlueprint core-view-projection
export function partitionProposals<Proposal extends ProposalShape>(
  proposals: readonly Proposal[],
  today: string,
): { pending: Proposal[]; expired: Proposal[]; decided: Proposal[] } {
  const isPending = (proposal: Proposal): boolean => isProposalPending(proposal, today);
  const isExpired = (proposal: Proposal): boolean => isProposalExpired(proposal, today);
  const shown = proposals.filter((proposal) => !isLearning(proposal));
  return {
    pending: shown.filter(isPending).toSorted(comparePending),
    expired: shown.filter(isExpired).toSorted(compareNewestFirst),
    decided: shown
      .filter((proposal) => !isPending(proposal) && !isExpired(proposal))
      .toSorted(compareNewestFirst),
  };
}

export const PROPOSALS_PATH = '/proposals';

export function findProposal<Proposal extends { readonly slug: string }>(
  proposals: readonly Proposal[],
  slug: string,
): Proposal | null {
  return proposals.find((proposal) => proposal.slug === slug) ?? null;
}

export function selectProposalStatus(
  proposal: Pick<ProposalShape, 'status' | 'expiresOn' | 'category'>,
  today: string,
): string {
  return isProposalExpired(proposal, today) ? EXPIRED_STATUS : proposal.status;
}

const PRIORITY_TONE: Readonly<Record<string, ChipTone>> = {
  haute: 'bronze',
  normale: 'neutral',
  basse: 'outline',
};

export function selectPriorityTone(priority: string): ChipTone {
  return PRIORITY_TONE[priority] ?? 'neutral';
}

const PRIORITY_LABEL_KEY: Readonly<Record<string, ParseKeys>> = {
  haute: 'proposals.priority.high',
  normale: 'proposals.priority.normal',
  basse: 'proposals.priority.low',
};

export function selectPriorityLabelKey(priority: string): ParseKeys {
  return PRIORITY_LABEL_KEY[priority] ?? 'proposals.priority.normal';
}

const CATEGORY_LABEL_KEY: Readonly<Record<string, ParseKeys>> = {
  action: 'proposals.category.action',
  initiative: 'proposals.category.initiative',
  idee: 'proposals.category.idea',
  logistique: 'proposals.category.logistics',
  construction: 'proposals.category.build',
};

export function selectCategoryLabelKey(category: string): ParseKeys {
  return CATEGORY_LABEL_KEY[category] ?? 'proposals.category.other';
}

const STATUS_LABEL_KEY: Readonly<Record<string, ParseKeys>> = {
  proposee: 'proposals.status.pending',
  acceptee: 'proposals.status.accepted',
  refusee: 'proposals.status.refused',
  faite: 'proposals.status.completed',
  expiree: 'proposals.status.expired',
};

export function selectStatusLabelKey(status: string): ParseKeys {
  return STATUS_LABEL_KEY[status] ?? 'proposals.status.pending';
}

const STATUS_TONE: Readonly<Record<string, ChipTone>> = {
  acceptee: 'success',
  faite: 'success',
  refusee: 'neutral',
  expiree: 'outline',
};

export function selectStatusTone(status: string): ChipTone {
  return STATUS_TONE[status] ?? 'bronze';
}

export interface DecisionChoice {
  readonly decision: ProposalDecision;
  readonly option?: string;
}

export interface DecisionPayload extends DecisionChoice {
  readonly comment?: string;
}

export function buildDecisionPayload(choice: DecisionChoice, comment: string): DecisionPayload {
  const trimmed = comment.trim();
  return trimmed.length > 0 ? { ...choice, comment: trimmed } : choice;
}

const REFUSAL_ONLY: readonly ProposalDecision[] = ['refusee'];

export function selectSheetDecisions(options: readonly string[]): readonly ProposalDecision[] {
  return options.length > 0 ? REFUSAL_ONLY : PROPOSAL_DECISIONS;
}

export const PROPOSAL_SHEET_ACTION: Readonly<
  Record<ProposalDecision, { readonly labelKey: ParseKeys; readonly icon: IconName }>
> = {
  acceptee: { labelKey: 'proposals.accept', icon: 'check' },
  refusee: { labelKey: 'proposals.refuse', icon: 'close' },
};

export const PROPOSAL_SHEET_OPEN_ACTION: {
  readonly labelKey: ParseKeys;
  readonly icon: IconName;
} = { labelKey: 'proposals.open', icon: 'open' };

export interface ProposalCardIntent {
  readonly hasChoices: boolean;
  readonly nameKey: ParseKeys;
}

export function selectProposalCardIntent(options: readonly string[]): ProposalCardIntent {
  const hasChoices = options.length > 0;
  return {
    hasChoices,
    nameKey: hasChoices ? 'proposals.board.open-name' : 'proposals.board.accept-name',
  };
}

const LEARNING_SLUG_PATTERN = /^\d{4}-\d{2}-\d{2}-appris-/;

const MARKDOWN_LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/g;
const MARKDOWN_MARK_PATTERN = /[*`]+|^\s*(?:#+|>|[-+])\s+/gm;
const WHITESPACE_RUN_PATTERN = /\s+/g;

export function selectReasonText(why: string): string {
  return convertWikilinksToMarkdown(why)
    .replaceAll(MARKDOWN_LINK_PATTERN, '$1')
    .replaceAll(MARKDOWN_MARK_PATTERN, '')
    .replaceAll(WHITESPACE_RUN_PATTERN, ' ')
    .trim();
}

export function selectProposalLabelKey(slug: string, category: string): ParseKeys {
  return LEARNING_SLUG_PATTERN.test(slug)
    ? 'proposals.board.learning'
    : selectCategoryLabelKey(category);
}
