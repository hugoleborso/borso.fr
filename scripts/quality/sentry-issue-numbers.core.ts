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

export function listForgottenIssues(
  judged: readonly string[],
  newest: readonly string[],
): readonly string[] {
  const read = new Set(judged.map(readIssueRank));
  const last = Math.max(0, ...read, ...newest.map(readIssueRank));
  return Array.from({ length: last }, (_, index) => index + 1)
    .filter((rank) => !read.has(rank))
    .map(nameIssue);
}
