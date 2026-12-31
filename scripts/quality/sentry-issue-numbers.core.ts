// @FollowsBlueprint utils-pure-module
export interface SentryIssueStatuses {
  readonly open: readonly string[];
  readonly closed: readonly string[];
}

const ISSUE_DIGITS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function readIssueRank(issue: string): number {
  let rank = 0;
  for (const digit of issue.slice(issue.indexOf('-') + 1))
    rank = rank * ISSUE_DIGITS.length + ISSUE_DIGITS.indexOf(digit);
  return rank;
}

function writeIssueNumber(rank: number): string {
  const digit = ISSUE_DIGITS.charAt(rank % ISSUE_DIGITS.length);
  const left = Math.floor(rank / ISSUE_DIGITS.length);
  return left === 0 ? digit : `${writeIssueNumber(left)}${digit}`;
}

function nameIssue(rank: number): string {
  return `BORSOFR-${writeIssueNumber(rank)}`;
}

export interface IssueRange {
  readonly forgotten: readonly string[];
  readonly last: string;
  readonly next: string;
}

export function measureIssueRange(issues: readonly string[]): IssueRange {
  const read = new Set(issues.map(readIssueRank));
  const last = Math.max(0, ...read);
  return {
    forgotten: Array.from({ length: last }, (_, index) => index + 1)
      .filter((rank) => !read.has(rank))
      .map(nameIssue),
    last: nameIssue(last),
    next: nameIssue(last + 1),
  };
}
