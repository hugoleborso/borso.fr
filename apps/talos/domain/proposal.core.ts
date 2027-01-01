import { z } from 'zod';
import { setFrontMatterValue, splitFrontMatter } from './front-matter.core';
import { readSection } from './markdown-page.core';

export const PROPOSAL_DECISIONS = ['acceptee', 'refusee'] as const;
export const PENDING_PROPOSAL_STATUS = 'proposee';
const REVOCABLE_STATUSES: readonly string[] = PROPOSAL_DECISIONS;

export type ProposalDecision = (typeof PROPOSAL_DECISIONS)[number];

export const MAXIMUM_DECISION_OPTION_LENGTH = 200;
export const MAXIMUM_DECISION_COMMENT_LENGTH = 2000;
const DECISION_LINE_FRAME_ALLOWANCE = 300;
export const MAXIMUM_DECISION_LINE_LENGTH =
  MAXIMUM_DECISION_OPTION_LENGTH + MAXIMUM_DECISION_COMMENT_LENGTH + DECISION_LINE_FRAME_ALLOWANCE;

export const LEARNING_CATEGORY = 'apprentissage';

export const learningSchema = z.object({
  destination: z.string(),
  branch: z.string(),
  commit: z.string(),
  diff: z.string(),
});

export type Learning = z.infer<typeof learningSchema>;

export const proposalSchema = z.object({
  slug: z.string(),
  category: z.string(),
  status: z.string(),
  title: z.string(),
  priority: z.string(),
  createdOn: z.string(),
  expiresOn: z.string().optional(),
  why: z.string(),
  draft: z.string(),
  options: z.array(z.string()),
  decisions: z.array(z.string()),
  learning: learningSchema.optional(),
});

export type Proposal = z.infer<typeof proposalSchema>;

export interface DecisionRecord {
  readonly decision: ProposalDecision;
  readonly option?: string | undefined;
  readonly comment?: string | undefined;
  readonly decidedAt: string;
}

const PROPOSAL_TYPE = 'proposition';
const WHY_HEADING = 'Pourquoi';
const DRAFT_HEADING = 'Ce que Talos propose';
const OPTIONS_HEADING = 'Options';
const MINIMUM_OPTION_COUNT = 2;
const DECISION_HEADING = 'Décision';
const DIFF_HEADING = 'Diff';
const FENCED_BLOCK_PATTERN = /```[^\n]*\n([\s\S]*?)\n?```/;
const DECISION_HEADING_LINE = `## ${DECISION_HEADING}`;
const LIST_ITEM_PREFIX = '- ';
const LINE_BREAK = '\n';
const LINE_BREAKS_PATTERN = /\s*[\r\n]+\s*/g;
const CANCELLATION_LABEL = 'décision annulée';
const DECISION_LABELS: Readonly<Record<ProposalDecision, string>> = {
  acceptee: 'acceptée',
  refusee: 'refusée',
};

function listItems(section: string | null): string[] {
  // Stryker disable next-line StringLiteral: equivalent mutant, any fallback without a leading "- " is filtered out below exactly like the empty string.
  return (section ?? '')
    .split(LINE_BREAK)
    .filter((line) => line.startsWith(LIST_ITEM_PREFIX))
    .map((line) => line.slice(LIST_ITEM_PREFIX.length).trim());
}

function listOptions(section: string | null): string[] {
  const options = [...new Set(listItems(section).filter((option) => option !== ''))];
  return options.length < MINIMUM_OPTION_COUNT ? [] : options;
}

function readFencedContent(section: string): string {
  const match = FENCED_BLOCK_PATTERN.exec(section);
  return match === null ? section : String(match[1]);
}

function readLearning(frontMatter: Readonly<Record<string, string>>, body: string): Learning {
  return {
    destination: frontMatter.destination ?? '',
    branch: frontMatter.branche ?? '',
    commit: frontMatter.commit ?? '',
    diff: readFencedContent(readSection(body, DIFF_HEADING) ?? ''),
  };
}

// @FollowsBlueprint core-parse-untrusted
export function parseProposal(slug: string, markdown: string): Proposal | null {
  const { frontMatter, body } = splitFrontMatter(markdown);
  if (frontMatter.type !== PROPOSAL_TYPE) return null;
  const expiresOn = frontMatter.expire ?? '';
  const category = frontMatter.categorie ?? '';
  return {
    slug,
    category,
    status: frontMatter.statut ?? '',
    title: frontMatter.titre ?? slug,
    priority: frontMatter.priorite ?? '',
    createdOn: frontMatter.cree ?? '',
    ...(expiresOn === '' ? {} : { expiresOn }),
    why: readSection(body, WHY_HEADING) ?? '',
    draft: readSection(body, DRAFT_HEADING) ?? '',
    options: listOptions(readSection(body, OPTIONS_HEADING)),
    decisions: listItems(readSection(body, DECISION_HEADING)),
    ...(category === LEARNING_CATEGORY ? { learning: readLearning(frontMatter, body) } : {}),
  };
}

const NEVER_EXPIRES = '9999-12-31';

type ProposalLifecycle = Pick<Proposal, 'status' | 'expiresOn' | 'category'>;

export function isLearning(proposal: Pick<Proposal, 'category'>): boolean {
  return proposal.category === LEARNING_CATEGORY;
}

function hasExpired(proposal: ProposalLifecycle, today: string): boolean {
  if (isLearning(proposal)) return false;
  return (proposal.expiresOn ?? NEVER_EXPIRES) < today;
}

export function isProposalPending(proposal: ProposalLifecycle, today: string): boolean {
  return proposal.status === PENDING_PROPOSAL_STATUS && !hasExpired(proposal, today);
}

export function isProposalExpired(proposal: ProposalLifecycle, today: string): boolean {
  return proposal.status === PENDING_PROPOSAL_STATUS && hasExpired(proposal, today);
}

export function isDecisionActionable(decision: ProposalDecision): boolean {
  return decision === 'acceptee';
}

export function isDecisionRevocable(status: string): boolean {
  return REVOCABLE_STATUSES.includes(status);
}

export function sortProposalsNewestFirst(proposals: readonly Proposal[]): Proposal[] {
  return [...proposals].sort(
    (left, right) =>
      right.createdOn.localeCompare(left.createdOn) || right.slug.localeCompare(left.slug),
  );
}

export type DecisionOptionCheck = 'offered' | 'not-offered';

export function checkDecisionOption(
  options: readonly string[],
  decision: ProposalDecision,
  option: string | undefined,
): DecisionOptionCheck {
  if (option === undefined) {
    return decision === 'acceptee' && options.length > 0 ? 'not-offered' : 'offered';
  }
  return decision === 'acceptee' && options.includes(option) ? 'offered' : 'not-offered';
}

export function formatDecisionLine(record: DecisionRecord): string {
  const comment = (record.comment ?? '').replaceAll(LINE_BREAKS_PATTERN, ' ').trim();
  const choice = record.option === undefined ? '' : ` (${record.option})`;
  const suffix = comment === '' ? '' : ` — ${comment}`;
  return `${LIST_ITEM_PREFIX}${record.decidedAt} : ${DECISION_LABELS[record.decision]}${choice}${suffix}`;
}

function findSectionEnd(lines: readonly string[], headingIndex: number): number {
  const nextHeadingOffset = lines.slice(headingIndex + 1).findIndex((line) => line.startsWith('#'));
  return nextHeadingOffset === -1 ? lines.length : headingIndex + 1 + nextHeadingOffset;
}

function lastContentIndexBefore(lines: readonly string[], start: number, end: number): number {
  const contentOffset = lines
    .slice(start, end)
    .map((line) => line.trim() !== '')
    .lastIndexOf(true);
  return start + contentOffset;
}

function insertDecisionLine(markdown: string, decisionLine: string): string {
  const lines = markdown.replace(/\n+$/, '').split(LINE_BREAK);
  const headingIndex = lines.findIndex((line) => line.trimEnd() === DECISION_HEADING_LINE);
  if (headingIndex === -1) {
    return [...lines, '', DECISION_HEADING_LINE, decisionLine, ''].join(LINE_BREAK);
  }
  const insertAfter = lastContentIndexBefore(
    lines,
    headingIndex,
    findSectionEnd(lines, headingIndex),
  );
  return [
    ...lines.slice(0, insertAfter + 1),
    decisionLine,
    ...lines.slice(insertAfter + 1),
    '',
  ].join(LINE_BREAK);
}

// @FollowsBlueprint core-serializer
export function applyProposalDecision(markdown: string, record: DecisionRecord): string {
  const withStatus = setFrontMatterValue(markdown, 'statut', record.decision);
  return insertDecisionLine(withStatus, formatDecisionLine(record));
}

export function formatCancellationLine(cancelledAt: string): string {
  return `${LIST_ITEM_PREFIX}${cancelledAt} : ${CANCELLATION_LABEL}`;
}

export function applyDecisionCancellation(markdown: string, cancelledAt: string): string {
  const withStatus = setFrontMatterValue(markdown, 'statut', PENDING_PROPOSAL_STATUS);
  return insertDecisionLine(withStatus, formatCancellationLine(cancelledAt));
}
